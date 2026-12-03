import React from "react";
import { Composition, registerRoot } from "remotion";
import { WhatsCartao, TOTAL } from "./WhatsCartao";

const Root: React.FC = () => (
  <Composition id="WhatsCartao" component={WhatsCartao} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
