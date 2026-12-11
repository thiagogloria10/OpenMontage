import React from "react";
import { Composition, registerRoot } from "remotion";
import { Douglas10, TOTAL_D10 } from "./Douglas10";
const Root: React.FC = () => (<Composition id="Douglas10" component={Douglas10} durationInFrames={Math.ceil(TOTAL_D10 * 30)} fps={30} width={1080} height={1920} />);
registerRoot(Root);
