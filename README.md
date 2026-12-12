# SortForge

[sortforge.github.io](https://sortforge.github.io/) publishes papers, interactive essays and a catalogue of sorting and median networks.

The search programs and proofs live in [sortforge](https://github.com/sortforge/sortforge). The C and Rust library lives in [ttsort](https://github.com/sortforge/ttsort). This repository includes the data, figures and fonts needed to build the site from a fresh checkout.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321/). Run `npm run verify` to check formatting, types, tests and links in the production build. Use `npm run format` to apply the project style.

`npm run offline` builds an edition that opens directly from `offline/index.html`. Keep that directory together when copying it. The offline edition bundles the circuit catalogue so the interactive viewer works without a server.

## Contributing

For a correction to a construction or timing, link to the source measurement or proof. For changes to an interactive figure, include a test for the underlying calculation and check the controls on a narrow screen. See [Contributing](CONTRIBUTING.md) for the authoring and data import instructions.

## Publishing

Pull requests run the same checks as the main branch. Successful builds of `main` publish only `dist/` to GitHub Pages. The production URL defaults to `https://sortforge.github.io/`. Set `SITE_URL` to change the origin when building a fork for another domain.

## License

The website code is available under the [MIT License](LICENSE). Papers, articles, logos and other artwork retain their original terms. The site code license grants no additional rights to those materials. See the [upstream and font notices](public/licenses/).
