import React from "react";
import { Composition, registerRoot } from "remotion";
import { Alarmes, TOTAL } from "./Alarmes";

const Root: React.FC = () => (
  <Composition id="Alarmes" component={Alarmes} durationInFrames={Math.ceil(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
