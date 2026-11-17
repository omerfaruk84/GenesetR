/**
 * Registers every ECharts chart type and component (the full "echarts" entry).
 *
 * Most charts import "echarts/core" and register only some parts with
 * echarts.use(); several use features they never register (markLine, legends,
 * visualMap, ...). That used to work because one page imported the full
 * "echarts" package and every page was in the same bundle. Since the pages are
 * loaded separately (components/main-view), the router loads this module
 * together with each page that draws charts, so the registrations do not
 * depend on which page was opened first. It is a chunk of its own, downloaded
 * once.
 */
import "echarts";
