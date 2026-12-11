import React from "react";
import { Composition, registerRoot } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "./CartaoFoco";

const Root: React.FC = () => (
  <>
    <Composition id="CartaoVertical" component={CartaoFoco} durationInFrames={Math.round(CARTAO_DUR * 30)} fps={30} width={1080} height={1920} />
    <Composition id="CartaoHorizontal" component={CartaoFoco} durationInFrames={Math.round(CARTAO_DUR * 30)} fps={30} width={1920} height={1080} />
  </>
);
registerRoot(Root);
