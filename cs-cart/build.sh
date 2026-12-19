#!/bin/sh
set -eu
cd "$(dirname "$0")"
export COPYFILE_DISABLE=1
stage=$(mktemp -d .build.XXXXXXXX)
trap 'rm -rf "$stage"' EXIT
# CS-Cart installs storefront templates from the themes repository.
mkdir -p "$stage/var/themes_repository/responsive/templates/addons"
cp -R design/themes/responsive/templates/addons/crossandsell "$stage/var/themes_repository/responsive/templates/addons/"
for src in app/addons/crossandsell design/backend/templates/addons/crossandsell js/addons/crossandsell var/langs/en/addons/crossandsell.po var/langs/tr/addons/crossandsell.po var/langs/ru/addons/crossandsell.po; do
    mkdir -p "$stage/$(dirname "$src")"
    cp -R "$src" "$stage/$src"
done
find "$stage" \( -name '.DS_Store' -o -name '._*' \) -delete
tar -czf "$stage/crossandsell.tgz" -C "$stage" app design js var
mv "$stage/crossandsell.tgz" crossandsell.tgz
