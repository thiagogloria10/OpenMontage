import React from "react";
import { Composition, registerRoot } from "remotion";
import { RedesCartao, TOTAL } from "./RedesCartao";

const Root: React.FC = () => (
  <Composition id="RedesCartao" component={RedesCartao} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
