import { EXAMS } from "./catalog.js";
import { mountFieldPlot } from "./field-plot.js";
import { mountControls } from "./controls.js";

EXAMS.forEach(exam => {
  new Image().src = exam.planetSrc;
  new Image().src = exam.orbitPlanetSrc;
});

const plotApi = mountFieldPlot();
mountControls(plotApi);
