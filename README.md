# Eversle website

```
npm install
npm run dev      # http://127.0.0.1:5180
npm run build    # writes the finished site to dist/
```

Upload the contents of `dist/` to any static host.

## Before launch

- `src/config.js`: form address, email, phone, call times. The form sends nothing until `formEndpoint` is set.
- `index.html`, section `terms`: confirm the four commitments (14 days, 24 hours, 100% ownership, no long contracts).
- `src/config.js`, `WORK`: the twelve sites are concepts. Replace them with real projects: put a 960x640 image in `public/work/` and edit the list.
- `index.html`, `og:image`: social networks need the full address, for example `https://your-domain/share.jpg`.

## Where things are

- `src/scene/`: the 3D film (astronaut, planet, town, camera path in `film.js`)
- `src/main.js`: loader, arch of covers, captions, scrolling sections
- `tools/`: scripts that render the covers, planet maps, astronaut cut-out and share image
