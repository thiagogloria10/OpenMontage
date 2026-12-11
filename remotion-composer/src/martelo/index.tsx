import React from "react";
import { Composition, registerRoot } from "remotion";
import { Martelo, MarteloFoco, TOTAL, TOTAL_FOCO } from "./Martelo";

const Root: React.FC = () => (
  <>
    <Composition id="MarteloFoco" component={MarteloFoco} durationInFrames={Math.ceil(TOTAL_FOCO * 30)} fps={30} width={1080} height={1920} />
    <Composition id="Martelo" component={Martelo} durationInFrames={Math.ceil(TOTAL * 30)} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);
