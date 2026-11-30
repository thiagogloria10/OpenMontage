import React from "react";
import { Composition, registerRoot } from "remotion";
import { NoChao, TOTAL_NC } from "./NoChao";

const Root: React.FC = () => (
  <Composition id="NoChao" component={NoChao} durationInFrames={Math.ceil(TOTAL_NC * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
