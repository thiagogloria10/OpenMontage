import React from "react";
import { Composition, registerRoot } from "remotion";
import { RecalcularRota, TOTAL, FPS } from "./RecalcularRota";
const Root: React.FC = () => (
  <Composition id="RecalcularRota" component={RecalcularRota} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
