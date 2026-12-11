import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteInclina, TOTAL } from "./CorteInclina";

const Root: React.FC = () => (
  <Composition id="CorteInclina" component={CorteInclina} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
