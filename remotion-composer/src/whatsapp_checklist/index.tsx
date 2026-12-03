import React from "react";
import { Composition, registerRoot } from "remotion";
import { Whats, TOTAL } from "./Whats";

const Root: React.FC = () => (
  <Composition id="Whats" component={Whats} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
