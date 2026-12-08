import React from "react";
import { Composition, registerRoot } from "remotion";
import { Sonho12, TOTAL } from "./Sonho12";

const Root: React.FC = () => (
  <Composition id="Sonho12" component={Sonho12} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
