import React from "react";
import styles from "./video-help.module.scss";

/**
 * Silent demonstration video of a module (Help page). Nothing is downloaded
 * until the visitor presses play.
 */
const VideoHelpPage = ({ videoFile, caption = "Demonstration" }) => (
  <figure className={styles.frame}>
    <figcaption className={styles.bar}>
      <span className={styles.caption}>{caption}</span>
      <span className={styles.note}>Recorded with the 2023 interface: the buttons look different now, the steps are the same.</span>
    </figcaption>
    <div className={styles.stage}>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- silent recording, no speech */}
      <video className={styles.video} preload="none" controls playsInline muted loop>
        <source src={videoFile} type="video/webm" />
        Your browser cannot play this video.
      </video>
    </div>
  </figure>
);

export default VideoHelpPage;
