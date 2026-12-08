import React from "react";
import { Composition, registerRoot } from "remotion";
import { Sonho3D, TOTAL } from "./Sonho3D";

const Root: React.FC = () => (
  <Composition id="Sonho3D" component={Sonho3D} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
