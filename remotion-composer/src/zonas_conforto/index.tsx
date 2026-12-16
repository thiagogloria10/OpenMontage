import React from "react";
import { Composition, registerRoot } from "remotion";
import { ZonasConforto, FPS, TOTAL } from "./ZonasConforto";

const Root: React.FC = () => (
  <Composition id="ZonasConforto" component={ZonasConforto} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
