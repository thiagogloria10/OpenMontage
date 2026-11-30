import React from "react";
import { Composition, registerRoot } from "remotion";
import { NoChao, TOTAL_NC } from "./NoChao";
import { NoChaoV2, TOTAL_V2 } from "./NoChaoV2";
import { NoChaoV3, TOTAL_V3 } from "./NoChaoV3";

const Root: React.FC = () => (
  <>
    <Composition id="NoChao" component={NoChao} durationInFrames={Math.ceil(TOTAL_NC * 30)} fps={30} width={1080} height={1920} />
    <Composition id="NoChaoV2" component={NoChaoV2} durationInFrames={Math.ceil(TOTAL_V2 * 30)} fps={30} width={1080} height={1920} />
    <Composition id="NoChaoV3" component={NoChaoV3} durationInFrames={Math.ceil(TOTAL_V3 * 30)} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);
