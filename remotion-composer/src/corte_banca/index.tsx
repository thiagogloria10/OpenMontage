import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteBanca, TOTAL } from "./CorteBanca";

const Root: React.FC = () => (
  <Composition id="CorteBanca" component={CorteBanca} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
