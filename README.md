# JoGr Move Calculator

A portable moving deposit calculator by Joshua Grullon. Set the carrier's line haul and card fee, calculate a deposit, and split the remaining balance between pickup and delivery.

[Open the calculator](https://calculator.jogr.tech/)

## Use it

Open `docs/index.html` in a current browser or serve the `docs` folder as a static site. No installation, build tools, API keys, accounts or database are required. Choose **Try example** for a sample, then **Exit example** to return to your own numbers.

1. Enter the carrier subtotal and the combined origin and destination charge. Enter zero if the latter does not apply.
2. Enter any discount and packing materials. Choose credit card or check / cash.
3. Set **Line haul** and **Card processing fee** to the percentages on your agreement. The starting values are 15% and 5%. The rate fields accept up to two decimal places.
4. Check the maximum binder. Copy the breakdown or use the printer button for a PDF. A quote above the limit must be corrected before saving, printing or copying.

**New quote** clears the amounts and keeps the rates, currency and method for the next quote. Each saved quote keeps its own settings. The currency selector changes labels only. There is no exchange-rate conversion. Use the same currency for all amounts.

## Calculation rules

| Amount | Rule |
| --- | --- |
| Line haul | Carrier subtotal × line haul rate |
| Binder | Origin and destination charge less discount |
| Card fee | (Line haul + binder) × card rate ÷ (1 − card rate). Zero for check / cash. |
| Deposit | Line haul + binder + card fee |
| Total move cost | Subtotal + binder + card fee + packing |
| Remaining balance | Subtotal − line haul + packing |
| Pickup and delivery | Split the balance evenly. An odd cent goes to pickup. |

Calculate with integer cents and rates in hundredths of a percent. Round the line haul and fee to the nearest cent, rounding ties upward. The deposit cannot exceed the carrier subtotal less line haul. Packing never increases this limit. The largest qualifying binder is found by testing whole cents against the rounded deposit. Some rate combinations cannot fit even a zero binder.

For example, a $4,000 carrier subtotal, $650 origin and destination charge, $100 discount and $150 packing at the starting card rates give a $1,210.53 deposit, $3,550.00 balance and $4,760.53 total.

## Privacy and storage

Only **Save quote** writes a quote to browser storage. Up to 50 quotes can be kept. Anyone using the same browser profile can access them. Clearing site data can erase history. Storage for local files or in private browsing depends on your browser. If storage fails, a warning explains that the current tab holds the data temporarily. No quote data is transmitted. Use short, non-sensitive names.

## Development

- `docs/quote.js` contains the calculation and validation rules. Set the starting percentages in `defaults`.
- `docs/app.js` manages the form, storage, clipboard, dialogs and print output.
- `docs/index.html` and `docs/style.css` define the layout, illustrations and print styles.
- Open `tests/index.html` to run the checks, or run `node -e "require('./docs/quote.js'); require('./tests/math.js')"` with Node installed.
- To make a single offline HTML file with Python 3, run `python3 bundle.py`. The original site folder also works on its own.

## Hosting a fork

Serve just the `docs` directory. Replace or remove `docs/CNAME` before publishing a fork. It identifies the original project's intended hostname. Configure your own host before pointing any DNS records at it. See [GitHub's custom domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

## License

The project uses the [MIT License](LICENSE). The bundled [DM Sans font](https://github.com/google/fonts/tree/main/ofl/dmsans) is distributed with its own [SIL Open Font License](docs/OFL.txt).
