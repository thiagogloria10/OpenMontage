import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteNadar, TOTAL } from "./CorteNadar";

const Root: React.FC = () => (
  <Composition id="CorteNadar" component={CorteNadar} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
