import React from "react";
import { Composition, registerRoot } from "remotion";
import { CerebroPipoca, TOTAL } from "./CerebroPipoca";

const Root: React.FC = () => (
  <Composition id="CerebroPipoca" component={CerebroPipoca} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
