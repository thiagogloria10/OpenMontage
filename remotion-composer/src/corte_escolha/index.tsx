import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteEscolha, TOTAL } from "./CorteEscolha";

const Root: React.FC = () => (
  <Composition id="CorteEscolha" component={CorteEscolha} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
