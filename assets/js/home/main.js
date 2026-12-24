import { mountFieldPlot } from "./field-plot.js";
import { mountControls } from "./controls.js";

const plotApi = mountFieldPlot();
mountControls(plotApi);
