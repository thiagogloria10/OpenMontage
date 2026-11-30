import React from "react";
import { Composition, registerRoot } from "remotion";
import { Titto, TOTAL_TITTO } from "./Titto";

const Root: React.FC = () => (
  <Composition id="Titto" component={Titto} durationInFrames={Math.ceil(TOTAL_TITTO * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
