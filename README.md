# Crochês da Mamãe

A crochet app in Brazilian Portuguese, made for my mum. Pick a picture or draw one, and it becomes a row-by-row recipe with every step shown in 3D yarn.

## Put it online

1. Upload everything in this folder to the repository, with `index.html` at the top level.
2. Go to Settings, then Pages. Choose "Deploy from a branch", then `main` and `/ (root)`.
3. After a minute or two the app is at `https://YOUR-NAME.github.io/REPO-NAME/`.

## Run it on a computer

There is nothing to install or build. Start a small web server in this folder and open http://localhost:8000:

    python3 -m http.server 8000

## Good to know

- Drawings and progress are saved in the browser, on the device being used.
- An internet connection is needed: three.js loads from jsDelivr.
- `pictures.js` holds the pictures and yarn colours, `recipe.js` writes the pattern, `stitch.js` makes the 3D stitches.
- `make-images.html` renders the images in `img/` again after a picture is changed.

Uses [three.js](https://threejs.org) (MIT) and the Fredoka typeface (SIL Open Font License, see `fredoka-LICENSE.txt`).
