import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteElogio, TOTAL } from "./CorteElogio";

const Root: React.FC = () => (
  <Composition id="CorteElogioReels" component={CorteElogio} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} defaultProps={{ vertical: true }} />
);
registerRoot(Root);
