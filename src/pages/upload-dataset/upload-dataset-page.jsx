import React, { useState, useEffect, useCallback, useRef } from 'react';
import { connect } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FaCloudUploadAlt, FaTimes } from 'react-icons/fa';
import { Notice, Panel, ToolbarButton } from '../../components/ui';
import styles from './upload-dataset-page.module.scss';
import { uploadDataset, checkUploadProgress } from '../../store/api';
import { addUserDataset, coreSettingsChanged, fetchDatasetsFromBackend } from '../../store/settings/core-settings';
import { correlationSettingsChanged } from '../../store/settings/correlation-settings';
import { ROUTES } from '../../common/routes';
import { afterPollError, POLL_INTERVAL_MS } from './upload-polling';
import { TitleRow } from "../../components/ui";

const REQUIREMENTS = [
  "CSV or TSV with genes in the rows and perturbations in the columns (or the other way round), or an aggregated AnnData .h5ad with perturbations in the rows",
  "Gene symbols (HGNC) as row or column names",
  "Raw counts or z-scores (say which below)",
  "At most 100 MB; at most 5 datasets per browser session",
];

const UPLOAD_STATUS = {
  IDLE: 'idle',
  UPLOADING: 'uploading',
  PROCESSING: 'processing',
  SUCCESS: 'success',
  ERROR: 'error'
};

const UploadDatasetPage = ({ sessionId, dispatch }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // Form state
  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isZScored, setIsZScored] = useState(false);
  const [isTransposed, setIsTransposed] = useState(false);

  // Upload state
  const [uploadStatus, setUploadStatus] = useState(UPLOAD_STATUS.IDLE);
  const [uploadId, setUploadId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [uploadedDataset, setUploadedDataset] = useState(null);

  // Drag and drop state
  const [isDragging, setIsDragging] = useState(false);

  // Validation
  const [fileError, setFileError] = useState('');
  const [nameError, setNameError] = useState('');

  // Validate file
  const validateFile = (file) => {
    if (!file) {
      setFileError('Please select a file');
      return false;
    }

    const validExtensions = ['.csv', '.tsv', '.txt', '.h5ad'];
    const fileName = file.name.toLowerCase();
    const isValidExtension = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValidExtension) {
      setFileError('Invalid file type. Please upload a CSV, TSV or h5ad file.');
      return false;
    }

    const maxSize = 100 * 1024 * 1024; // 100 MB
    if (file.size > maxSize) {
      setFileError(`File too large (${(file.size / 1024 / 1024).toFixed(2)} MB). Maximum is 100 MB.`);
      return false;
    }

    setFileError('');
    return true;
  };

  // Handle file selection
  const handleFileSelect = (selectedFile) => {
    if (validateFile(selectedFile)) {
      setFile(selectedFile);
      // Auto-fill name if empty
      if (!name) {
        const baseName = selectedFile.name.replace(/\.[^/.]+$/, "");
        setName(baseName);
      }
    }
  };

  // Handle file input change
  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelect(selectedFile);
    }
  };

  // Drag and drop handlers
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  // Poll upload progress. Returns { stop, delay }: transient failures (network,
  // 429, 5xx) are retried with backoff, see upload-polling.js
  const pollFailures = useRef(0);
  const pollProgress = useCallback(async (uploadId) => {
    try {
      const progressData = await checkUploadProgress(uploadId, sessionId);
      pollFailures.current = 0;
      setErrorMessage('');

      setProgress(progressData.progress || 0);
      setCurrentStep(progressData.message || progressData.step || '');

      if (progressData.status === 'completed') {
        setUploadStatus(UPLOAD_STATUS.SUCCESS);
        setUploadedDataset(progressData.dataset);

        // Add dataset to Redux store
        if (progressData.dataset && dispatch) {
          dispatch(addUserDataset(progressData.dataset));
        }

        // Refresh dataset list to include newly uploaded dataset
        if (sessionId && dispatch) {
          dispatch(fetchDatasetsFromBackend(sessionId));
        }

        return { stop: true };
      } else if (progressData.status === 'failed') {
        setUploadStatus(UPLOAD_STATUS.ERROR);
        setErrorMessage(progressData.error || 'Upload failed');
        return { stop: true };
      }

      return { stop: false, delay: POLL_INTERVAL_MS };
    } catch (error) {
      pollFailures.current += 1;
      const next = afterPollError(error, pollFailures.current);
      if (next.stop) {
        console.error('Error checking progress:', error);
        setUploadStatus(UPLOAD_STATUS.ERROR);
        setErrorMessage(
          error?.response?.data?.error?.message || error.message || 'Failed to check upload progress'
        );
        return next;
      }
      // the upload keeps running on the server: say so and try again
      setErrorMessage('The server did not answer; checking again…');
      return next;
    }
  }, [dispatch, sessionId]);

  // Start polling when upload ID is set
  useEffect(() => {
    if (!uploadId || uploadStatus !== UPLOAD_STATUS.PROCESSING) {
      return;
    }

    let isCancelled = false;
    let timeoutId;
    pollFailures.current = 0;

    const poll = async () => {
      if (isCancelled) return;

      const { stop, delay } = await pollProgress(uploadId);

      if (!stop && !isCancelled) {
        timeoutId = setTimeout(poll, delay || POLL_INTERVAL_MS);
      }
    };

    poll();

    return () => {
      isCancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [uploadId, uploadStatus, pollProgress]);

  // Handle upload
  const handleUpload = async () => {
    // Validate
    if (!file) {
      setFileError('Please select a file');
      return;
    }
    if (!name.trim()) {
      setNameError('Please enter a dataset name');
      return;
    }

    if (!validateFile(file)) {
      return;
    }

    if (!sessionId) {
      setErrorMessage('Session not initialized. Please refresh the page and try again.');
      return;
    }

    setNameError('');
    setUploadStatus(UPLOAD_STATUS.UPLOADING);
    setProgress(0);
    setCurrentStep('Uploading file...');
    setErrorMessage('');

    try {
      const result = await uploadDataset({
        file,
        name: name.trim(),
        description: description.trim(),
        isZScored,
        isTransposed,
        sessionId
      });

      setUploadId(result.upload_id);
      setUploadStatus(UPLOAD_STATUS.PROCESSING);
      setCurrentStep(result.message || 'Processing upload...');
    } catch (error) {
      console.error('Upload error:', error);
      setUploadStatus(UPLOAD_STATUS.ERROR);
      setErrorMessage(error.message || 'Upload failed');
    }
  };

  // Reset form
  const handleReset = () => {
    setFile(null);
    setName('');
    setDescription('');
    setIsZScored(false);
    setIsTransposed(false);
    setUploadStatus(UPLOAD_STATUS.IDLE);
    setUploadId(null);
    setProgress(0);
    setCurrentStep('');
    setErrorMessage('');
    setUploadedDataset(null);
    setFileError('');
    setNameError('');
  };

  // Navigate to analysis
  const handleStartAnalysis = () => {
    if (!uploadedDataset || !dispatch) return;

    // Set the uploaded dataset as the active dataset
    const datasetToSet = {
      id: uploadedDataset.id,
      perturbationCount: uploadedDataset.perturbationCount,
      geneCount: uploadedDataset.geneCount,
      isMixscape: uploadedDataset.isMixscape || false,
      name: uploadedDataset.name,
      isUserUploaded: true
    };

    dispatch(coreSettingsChanged({
      settingName: 'cellLine',
      newValue: datasetToSet
    }));

    // The Correlation page works on its own (multi-select) dataset selection:
    // pre-select the uploaded dataset there as well.
    dispatch(correlationSettingsChanged({
      settingName: 'selectedDatasets',
      newValue: [uploadedDataset.id]
    }));

    // Navigate to correlation page (better for testing uploaded data)
    navigate(ROUTES.CORRELATION);
  };

  const isFormValid = file && name.trim() && !fileError && !nameError && sessionId;
  const isUploading = uploadStatus === UPLOAD_STATUS.UPLOADING || uploadStatus === UPLOAD_STATUS.PROCESSING;
  // What is still missing before the upload can start
  const missing = !file ? "Choose a file" : !name.trim() ? "Enter a name" : "";

  return (
    <div className={styles.shell}>
      <div className={styles.uploadPage}>
        <TitleRow>
          <h1>Upload a dataset</h1>
        </TitleRow>
        <p className={styles.lead}>
          Analyse your own Perturb-seq matrix with every module of GeneSetR. The file is processed on our server and
          deleted after 48 hours.
        </p>
        <details className={styles.requirements} data-tour="requirements">
          <summary>What the file must look like</summary>
          <ul>
            {REQUIREMENTS.map((req) => (
              <li key={req}>{req}</li>
            ))}
          </ul>
        </details>

        {!sessionId && (
          <Panel title="Starting a session…">
            <div className={styles.progressTrack} aria-hidden="true">
              <div className={styles.progressIndeterminate} />
            </div>
            <p className={styles.help}>This takes a moment.</p>
          </Panel>
        )}

        {sessionId && uploadStatus === UPLOAD_STATUS.IDLE && (
          <Panel title="Your file">
            <div
              className={`${styles.dropZone} ${isDragging ? styles.dragging : ''} ${fileError ? styles.error : ''}`}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Choose a file to upload"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,.h5ad"
                onChange={handleFileChange}
                hidden
              />
              <FaCloudUploadAlt className={styles.uploadIcon} aria-hidden="true" />
              {file ? (
                <div className={styles.fileInfo}>
                  <span className={styles.fileName}>{file.name}</span>
                  <span className={styles.help}>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                  <ToolbarButton
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                      setFileError('');
                    }}
                  >
                    <FaTimes aria-hidden="true" size={11} /> Remove
                  </ToolbarButton>
                </div>
              ) : (
                <div className={styles.fileInfo}>
                  <span>Drop your file here, or click to choose one</span>
                  <span className={styles.help}>CSV, TSV or h5ad, at most 100 MB</span>
                </div>
              )}
            </div>
            {fileError && <Notice kind="danger" style={{ marginTop: 10 }}>{fileError}</Notice>}

            <label className={styles.field}>
              <span className={styles.label}>Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError('');
                }}
                aria-invalid={!!nameError}
                required
              />
              <span className={nameError ? styles.fieldError : styles.help}>
                {nameError || 'Shown in the dataset lists of the analysis pages'}
              </span>
            </label>

            <label className={styles.field}>
              <span className={styles.label}>Description (optional)</span>
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>

            <fieldset className={styles.options}>
              <legend className={styles.label}>The data</legend>
              <label className={styles.check}>
                <input type="checkbox" checked={isZScored} onChange={(e) => setIsZScored(e.target.checked)} />
                <span>
                  It is already z-scored
                  <span className={styles.help}>
                    Otherwise GeneSetR computes them for each gene across your perturbations.
                  </span>
                </span>
              </label>
              <label className={styles.check}>
                <input type="checkbox" checked={isTransposed} onChange={(e) => setIsTransposed(e.target.checked)} />
                <span>
                  Perturbations are in the rows, genes in the columns
                  <span className={styles.help}>The default is genes in the rows and perturbations in the columns.</span>
                </span>
              </label>
            </fieldset>
            <p className={styles.help}>
              Note: the built-in datasets are z-scored against control cells; an upload is z-scored against the mean of
              its own perturbations and clipped differently. Its values are therefore not on the same scale as the
              built-in datasets: compare patterns and rankings, not absolute z-values.
            </p>

            <div className={styles.actions}>
              <ToolbarButton variant="primary" onClick={handleUpload} disabled={!isFormValid}>
                <FaCloudUploadAlt aria-hidden="true" /> Upload and process
              </ToolbarButton>
              {missing && <span className={styles.help}>{missing}</span>}
            </div>
          </Panel>
        )}

        {isUploading && (
          <Panel title={uploadStatus === UPLOAD_STATUS.UPLOADING ? 'Uploading…' : 'Processing the dataset…'}>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
            <p className={styles.help}>
              {progress} %{currentStep ? ` · ${currentStep}` : ''}
            </p>
            <p className={styles.help}>This takes 2 to 5 minutes depending on the size. Keep this page open.</p>
            {errorMessage && <p className={styles.help} role="status">{errorMessage}</p>}
          </Panel>
        )}

        {uploadStatus === UPLOAD_STATUS.SUCCESS && (
          <Panel title="Ready">
            <Notice kind="success">
              "{uploadedDataset?.name || name}" is processed and ready to use
              {uploadedDataset
                ? `: ${uploadedDataset.geneCount} genes, ${uploadedDataset.perturbationCount} perturbations.`
                : '.'}{' '}
              It is deleted after 48 hours.
            </Notice>
            <div className={styles.actions}>
              <ToolbarButton variant="primary" onClick={handleStartAnalysis}>
                Open it in Correlation
              </ToolbarButton>
              <ToolbarButton onClick={handleReset}>Upload another dataset</ToolbarButton>
            </div>
          </Panel>
        )}

        {uploadStatus === UPLOAD_STATUS.ERROR && (
          <Panel title="The upload failed">
            <Notice kind="danger">{errorMessage}</Notice>
            <div className={styles.actions}>
              <ToolbarButton variant="primary" onClick={handleReset}>
                Try again
              </ToolbarButton>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
};

const mapStateToProps = (state) => ({
  sessionId: state?.settings?.core?.sessionId || null,
});

export default connect(mapStateToProps)(UploadDatasetPage);
