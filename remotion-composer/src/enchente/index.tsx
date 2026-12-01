import React from "react";
import { Composition, registerRoot } from "remotion";
import { Enchente, TOTAL_EN } from "./Enchente";
import { EnchenteV9, TOTAL_V9 } from "./EnchenteV9";
import { EnchenteV10, TOTAL_V10 } from "./EnchenteV10";
import { EnchenteV11, TOTAL_V11 } from "./EnchenteV11";

const Root: React.FC = () => (
  <>
    <Composition id="Enchente" component={Enchente} durationInFrames={Math.ceil(TOTAL_EN * 30)} fps={30} width={1080} height={1920} />
    <Composition id="EnchenteV9" component={EnchenteV9} durationInFrames={Math.round(TOTAL_V9 * 30)} fps={30} width={1080} height={1920} />
    <Composition id="EnchenteV10" component={EnchenteV10} durationInFrames={Math.round(TOTAL_V10 * 30)} fps={30} width={1080} height={1920} />
    <Composition id="EnchenteV11" component={EnchenteV11} durationInFrames={Math.round(TOTAL_V11 * 30)} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);
