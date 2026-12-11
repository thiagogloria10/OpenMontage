import React from "react";
import { Composition, registerRoot } from "remotion";
import { Lorax, TOTAL } from "./Lorax";

const Root: React.FC = () => (
  <Composition id="Lorax" component={Lorax} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
