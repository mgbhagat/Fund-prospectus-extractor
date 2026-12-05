/* Phrasing corpus: how major managers word the three dealing terms.
 * Sentences follow the wording of public prospectuses (2016-2026) read during
 * research on 5 Dec 2026; fund-specific details are generalised. Each entry:
 * [manager, structure, field, sentence, expected value (null = must not invent one)].
 */
module.exports = [
  // ---- settlement period (redemption proceeds)
  ["BlackRock", "Lux SICAV", "redemption", "Redemption payments will normally be despatched in the relevant currency on the third Business Day following the relevant Dealing Day.", "3 business days"],
  ["BlackRock", "UK unit trust", "redemption", "The proceeds will be sent to unitholders by the close of business on the third Business Day after the later of the valuation point at which the repurchase instruction was processed.", "3 business days"],
  ["M&G", "UK OEIC", "redemption", "Payment of redemption proceeds will be made no more than three business days after the valuation point at which the selling order is executed.", "3 business days"],
  ["M&G", "UK OEIC", "redemption", "Redemption proceeds will be paid to investors by bank transfer by the settlement date quoted on the contract note. This should be no more than three business days after the valuation point at which the selling order is executed.", "3 business days"],
  ["Fidelity", "Lux SICAV", "redemption", "On redemption, the Management Company will aim to make settlement payments within three business days, without however exceeding 5 business days.", "3 business days"],
  ["Fidelity", "Lux SICAV", "redemption", "Payment of redemption proceeds will normally be made within five business days of receipt of completed redemption documentation.", "5 business days"],
  ["abrdn", "Lux SICAV", "redemption", "All share classes will settle on a T+3 basis for both purchases and redemptions unless specifically stated otherwise.", "3 business days"],
  ["abrdn", "Lux SICAV", "redemption", "Settlement period for redemptions T+3", "3 business days"],
  ["PIMCO", "Irish plc", "redemption", "For Institutional Classes, redemption proceeds will normally be paid on the Business Day after the relevant Dealing Day.", "1 business day"],
  ["PIMCO", "Irish plc", "redemption", "For E Classes, redemption proceeds will normally be paid by the third Business Day after the relevant Dealing Day.", "3 business days"],
  ["T. Rowe Price", "US 40-Act", "redemption", "Redemption proceeds are normally sent by the second business day after the redemption request is received and processed.", "2 business days"],
  ["T. Rowe Price", "US 40-Act", "redemption", "Redemption proceeds sent by wire are typically credited to your bank account on the business day after the redemption.", "1 business day"],
  ["Legal & General", "UK unit trust", "redemption", "The redemption proceeds will be paid not later than the close of business on the fourth Business Day after the Valuation Point.", "4 business days"],
  ["Legal & General", "UK unit trust", "redemption", "Payment for units sold will be made within four Business Days from the Valuation Point at which the Unitholder's Units are sold.", "4 business days"],
  ["Vanguard", "US 40-Act", "redemption", "Redemption proceeds are normally sent within two business days after your redemption request is received.", "2 business days"],
  ["Vanguard", "Irish plc", "redemption", "Settlement of redemptions will normally take place within three Business Days of the relevant Dealing Day.", "3 business days"],
  ["Schroders", "Lux SICAV", "redemption", "Redemption proceeds are normally paid by bank transfer within three Business Days of the relevant Dealing Day.", "3 business days"],
  ["JPMorgan", "Lux SICAV", "redemption", "Payment of redemption proceeds will normally be made in the share class currency within three Business Days of the relevant Valuation Day.", "3 business days"],
  ["Amundi", "Lux SICAV", "redemption", "Redemption proceeds are paid within three Business Days after the relevant Valuation Day.", "3 business days"],
  ["Allianz GI", "Lux SICAV", "redemption", "Redemption proceeds are paid out within two Valuation Days after the relevant Trade Date.", "2 valuation days"],
  ["UBS", "Lux SICAV", "redemption", "The redemption amount is paid out within two business days after the order date.", "2 business days"],
  ["Janus Henderson", "Lux SICAV", "redemption", "Redemption monies will be paid normally by telegraphic transfer three Business Days after the relevant Dealing Day.", "3 business days"],
  ["Invesco", "Lux SICAV", "redemption", "Redemption payments in relation to an SFC authorised Fund should be paid no later than one calendar month after receipt of a properly documented redemption request.", null],
  ["HSBC", "Irish ICAV", "redemption", "A contract note will normally be sent to Shareholders within 2 Business Days of the relevant Dealing Day.", null],
  // ---- order cut-off
  ["JPMorgan", "UK ICVC", "cutoff", "Dealing Requests received before 12:00 p.m. UK time on any Dealing Day will be processed that day.", "12:00 p.m. UK time"],
  ["M&G", "UK OEIC", "cutoff", "Requests to buy and sell Shares received before 12:00 noon (UK time) on a Dealing Day will be executed at the price calculated at that valuation point.", "12:00 noon (UK time)"],
  ["M&G", "UK OEIC", "cutoff", "Requests to redeem Shares must be received before 11:30am CET on a Dealing Day.", "11:30am CET"],
  ["Fidelity", "Lux SICAV", "cutoff", "Standard dealing cut-off time is 5.00 pm Hong Kong time.", "5.00 pm Hong Kong time"],
  ["Invesco", "Lux SICAV", "cutoff", "The Dealing Cut-off Point is 5:00 p.m. (Hong Kong Time) on each Dealing Day of the relevant Fund.", "5:00 p.m. (Hong Kong Time)"],
  ["Amundi", "Lux SICAV", "cutoff", "Orders received by the Transfer Agent before 14:00 CET on a Business Day will be processed that day.", "14:00 CET"],
  ["PIMCO", "Irish plc", "cutoff", "For all Classes, the Dealing Deadline is 4.00p.m. Irish time on the Dealing Day.", "4.00p.m. Irish time"],
  ["abrdn", "Lux SICAV", "cutoff", "Cut off time for dealing 13:00 (Luxembourg time)", "13:00 (Luxembourg time)"],
  ["UBS", "Lux SICAV", "cutoff", "Orders must be received no later than by 15:00 Central European Time on a business day (order date).", "15:00 Central European Time"],
  ["T. Rowe Price", "US 40-Act", "cutoff", "Orders received in correct form by the close of the NYSE, which is normally 4 p.m. ET, are priced at that day's net asset value.", "4 p.m. ET"],
  ["JPMorgan", "Lux SICAV", "cutoff", "Applications received before 17:00 (Hong Kong time) on a HK Dealing Day will be executed that day.", "17:00 (Hong Kong time)"],
  ["BlackRock", "UK unit trust", "cutoff", "Dealing cut off point 10.00 am", "10.00 am"],
  ["Schroders", "Lux SICAV", "cutoff", "Applications received by the Management Company before 13.00 Luxembourg time on a Dealing Day will be executed at that day's Net Asset Value.", "13.00 Luxembourg time"],
  ["Vanguard", "US 40-Act", "cutoff", "Purchase requests received before the close of regular trading on the NYSE, generally 4 p.m., Eastern time, will receive that day's price.", "4 p.m., Eastern time"],
  ["Janus Henderson", "Lux SICAV", "cutoff", "The dealing cut-off is 13:00 Luxembourg time on the relevant Dealing Day.", "13:00 Luxembourg time"],
  // ---- dealing calendar
  ["M&G", "UK OEIC", "calendar", "Dealing Day: Monday to Friday except for bank holidays in England and Wales and other days at the ACD's discretion.", "Monday to Friday except bank holidays"],
  ["T. Rowe Price", "US 40-Act", "calendar", "Shares of the fund may be purchased, redeemed, or exchanged on any day the New York Stock Exchange is open for business.", "each day the NYSE is open"],
  ["UBS", "Lux SICAV", "calendar", "Shares in respect of any Sub-Fund are issued and redeemed on every business day.", "on every business day"],
  ["Legal & General", "UK unit trust", "calendar", "Each Business Day will constitute a Dealing Day for the purchase and sale of units.", "on each Business Day"],
  ["Allianz GI", "Lux SICAV", "calendar", "Dealing Day means the day on which Shares are issued, redeemed, converted or transferred, which is each Business Day unless otherwise stated.", "on each Business Day"],
  ["abrdn", "Lux SICAV", "calendar", "Dealing Days: any Business Day other than days during a period of suspension of dealing in Shares.", "on any Business Day"],
  ["Amundi", "Lux SICAV", "calendar", "Orders received before 14:00 CET on a Business Day will be processed at the NAV calculated for that Business Day.", "on any Business Day"],
  ["Vanguard", "US 40-Act", "calendar", "You can buy or sell shares of the fund on each day the NYSE is open for trading.", "each day the NYSE is open"],
  ["BlackRock", "UK unit trust", "calendar", "Dealing day Normally daily between 8.30 am and 5.30 pm", "daily"],
  ["Fidelity", "Lux SICAV", "calendar", "Shares may be bought or sold on each Valuation Date, which is any Business Day.", "on each Valuation Date"]
];
