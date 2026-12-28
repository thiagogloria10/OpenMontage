import React from "react";
import { Composition, registerRoot } from "remotion";
import { PerfeccionistaAge, FPS, TOTAL } from "./PerfeccionistaAge";
const Root: React.FC = () => <Composition id="PerfeccionistaAge" component={PerfeccionistaAge} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
