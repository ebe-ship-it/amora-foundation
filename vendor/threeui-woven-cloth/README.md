# ThreeUI Woven Cloth source

The seven registered files are from `https://threeui.com/source-code/woven-cloth.json`. Their SHA-256 values match the original Amora integration brief. The four registered HTML files also match the decoded HTML in the publisher’s MIT `@designcodeio/threeui@1.2.0` package. The six other HTML imports required by NeuformCraftEffects are the publisher’s unmodified HTML decoded from the same package.

The application mounts the registered WovenCloth component in its own sandboxed source document. The build supplies local runtime URLs for the active cloth document. The registered files are preserved byte-for-byte.

Verify the files by running `sha256sum -c SHA256SUMS.txt` in this directory.
