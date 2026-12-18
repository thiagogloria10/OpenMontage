import React from "react";
import { Composition, registerRoot } from "remotion";
import { Plateia, TOTAL, FPS } from "./Plateia";
import { Plateia3D, TOTAL as TOTAL3D } from "./Plateia3D";
const Root: React.FC = () => (
  <>
    <Composition id="Plateia" component={Plateia} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
    <Composition id="Plateia3D" component={Plateia3D} durationInFrames={Math.round(TOTAL3D * FPS)} fps={FPS} width={1080} height={1920} />
  </>
);
registerRoot(Root);
