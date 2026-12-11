import React from "react";
import { Composition, registerRoot } from "remotion";
import { PrimeiroPasso, TOTAL } from "./PrimeiroPasso";

const Root: React.FC = () => (
  <>
    <Composition id="PrimeiroPasso" component={PrimeiroPasso} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1920} height={1080} defaultProps={{ vertical: false }} />
    <Composition id="PrimeiroPassoReels" component={PrimeiroPasso} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} defaultProps={{ vertical: true }} />
  </>
);
registerRoot(Root);
