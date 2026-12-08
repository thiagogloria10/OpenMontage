import React from "react";
import { Composition, registerRoot } from "remotion";
import { Talentoso3D, TOTAL } from "./Talentoso3D";

const Root: React.FC = () => (
  <Composition id="Talentoso3D" component={Talentoso3D} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
