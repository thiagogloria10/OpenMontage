import React from "react";
import { Composition, registerRoot } from "remotion";
import { OtimismoVida, TOTAL, FPS } from "./OtimismoVida";
const Root: React.FC = () => (
  <Composition id="OtimismoVida" component={OtimismoVida} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
