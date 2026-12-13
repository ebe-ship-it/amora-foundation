import { WovenCloth } from '../vendor/threeui-woven-cloth/src/shaders/woven-cloth/WovenCloth';

export default function WovenClothPanel() {
  return <div className="woven-frame">
    <WovenCloth variant="woven-cloth" hue={0} saturation={1} brightness={1} />
  </div>;
}
