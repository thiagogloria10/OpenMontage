import React from "react";
import { Composition, registerRoot } from "remotion";
import { VidaTrintaDias, TOTAL, FPS } from "./VidaTrintaDias";
const Root: React.FC = () => (
  <Composition id="VidaTrintaDias" component={VidaTrintaDias} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
