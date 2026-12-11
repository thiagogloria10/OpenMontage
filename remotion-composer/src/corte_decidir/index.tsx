import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteDecidir, TOTAL } from "./CorteDecidir";

const Root: React.FC = () => (
  <Composition id="CorteDecidir" component={CorteDecidir} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
