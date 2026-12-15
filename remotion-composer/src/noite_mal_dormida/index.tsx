import React from "react";
import { Composition, registerRoot } from "remotion";
import { NoiteMalDormida, TOTAL } from "./NoiteMalDormida";

const Root: React.FC = () => (
  <Composition id="NoiteMalDormida" component={NoiteMalDormida} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
