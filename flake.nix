{
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs =
    {
      self,
      nixpkgs,
      flake-utils,
    }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs {
          inherit system;
          overlays = [ bunOverlay ];
        };
        # tools/bun/update-release.mjs pins this Bun and package.json's packageManager together.
        bunOverlay = final: prev: {
          bun =
            let
              release = builtins.fromJSON (builtins.readFile ./tools/bun/releases.json);
              platform =
                {
                  aarch64-darwin = "darwin-arm64";
                  aarch64-linux = "linux-arm64";
                  x86_64-linux = "linux-x64";
                }
                .${system};
            in
            prev.bun.overrideAttrs {
              inherit (release) version;
              src = final.fetchurl { inherit (release.platforms.${platform}) url sha256; };
              sourceRoot = "package/bin";
            };
        };
      in
      {
        formatter = pkgs.nixfmt-tree;

        devShells.default = pkgs.mkShell.override { stdenv = pkgs.clangStdenv; } {
          packages = with pkgs; [
            bun
            commitlint
            nodejs_26
            prek
          ];
        };
      }
    );
  nixConfig = {
    extra-substituters = [
      "https://spikonado.cachix.org"
    ];
    extra-trusted-public-keys = [
      "spikonado.cachix.org-1:MwA4hqRN0+DdP7/UnTn0yvJgVu65S1S0QVnAnsguev4="
    ];
  };
}
