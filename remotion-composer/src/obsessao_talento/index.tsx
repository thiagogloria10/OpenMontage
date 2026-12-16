import React from "react";
import { Composition, registerRoot } from "remotion";
import { ObsessaoTalento, TOTAL, FPS } from "./ObsessaoTalento";
const Root: React.FC = () => (
  <Composition id="ObsessaoTalento" component={ObsessaoTalento} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
