import React from "react";
import { Composition, registerRoot } from "remotion";
import { Segunda, TOTAL } from "./Segunda";

const Root: React.FC = () => (
  <Composition id="Segunda" component={Segunda} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
