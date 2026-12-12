window.SA_PL = `Johannesburg|GP|-26.2041|28.0473
Pretoria (Tshwane)|GP|-25.7479|28.2293
Soweto|GP|-26.2678|27.8585
Sandton|GP|-26.1076|28.0567
Centurion|GP|-25.8603|28.1894
Midrand|GP|-25.9992|28.1263
Benoni|GP|-26.1885|28.3208
Boksburg|GP|-26.2125|28.2596
Germiston|GP|-26.2309|28.1677
Roodepoort|GP|-26.1625|27.8672
Randburg|GP|-26.0936|28.0064
Krugersdorp|GP|-26.1017|27.7733
Vereeniging|GP|-26.6731|27.9261
Vanderbijlpark|GP|-26.7114|27.8379
Alberton|GP|-26.2677|28.1220
Springs|GP|-26.25|28.45
Kempton Park|GP|-26.1|28.23
Tembisa|GP|-25.9964|28.2268
Alexandra|GP|-26.1028|28.0956
Mamelodi|GP|-25.7137|28.3585
Soshanguve|GP|-25.5169|28.1019
Randfontein|GP|-26.185|27.701
Cape Town|WC|-33.9249|18.4241
Stellenbosch|WC|-33.9321|18.8602
Paarl|WC|-33.7342|18.9621
George|WC|-33.963|22.4617
Mossel Bay|WC|-34.1831|22.146
Knysna|WC|-34.0363|23.0471
Worcester|WC|-33.6465|19.4485
Hermanus|WC|-34.4187|19.2345
Mitchells Plain|WC|-34.05|18.6167
Khayelitsha|WC|-34.0396|18.6746
Somerset West|WC|-34.0782|18.8433
Oudtshoorn|WC|-33.592|22.202
Bellville|WC|-33.9|18.63
Malmesbury|WC|-33.4614|18.7283
Gqeberha (Port Elizabeth)|EC|-33.9608|25.6022
East London|EC|-33.0153|27.9116
Mthatha|EC|-31.5889|28.7844
Makhanda (Grahamstown)|EC|-33.3042|26.5328
Komani (Queenstown)|EC|-31.8976|26.8753
Kariega (Uitenhage)|EC|-33.7578|25.397
Jeffreys Bay|EC|-34.0505|24.9206
Bhisho|EC|-32.847|27.442
Butterworth|EC|-32.33|28.15
Durban|KZN|-29.8587|31.0218
Pietermaritzburg|KZN|-29.6006|30.3794
Richards Bay|KZN|-28.783|32.0377
Ladysmith|KZN|-28.5522|29.7794
Newcastle|KZN|-27.7577|29.9318
Umlazi|KZN|-29.9667|30.8833
Pinetown|KZN|-29.8167|30.8667
Ballito|KZN|-29.539|31.214
Port Shepstone|KZN|-30.7414|30.455
Empangeni|KZN|-28.75|31.9
Vryheid|KZN|-27.769|30.794
KwaDukuza (Stanger)|KZN|-29.327|31.29
Bloemfontein|FS|-29.0852|26.1596
Welkom|FS|-27.9774|26.7346
Bethlehem|FS|-28.23|28.307
Kroonstad|FS|-27.65|27.2333
Sasolburg|FS|-26.8167|27.8167
Parys|FS|-26.9|27.46
Botshabelo|FS|-29.2333|26.7167
Phuthaditjhaba|FS|-28.5333|28.8167
Polokwane|LP|-23.9045|29.4689
Tzaneen|LP|-23.8332|30.1635
Thohoyandou|LP|-22.9456|30.485
Musina|LP|-22.353|30.04
Mokopane|LP|-24.1944|29.0097
Lephalale|LP|-23.6833|27.7167
Phalaborwa|LP|-23.943|31.141
Makhado (Louis Trichardt)|LP|-23.043|29.904
Mbombela (Nelspruit)|MP|-25.4753|30.9694
eMalahleni (Witbank)|MP|-25.8713|29.2332
Secunda|MP|-26.55|29.17
Middelburg|MP|-25.77|29.465
Ermelo|MP|-26.533|29.983
Standerton|MP|-26.933|29.25
Mashishing (Lydenburg)|MP|-25.097|30.457
White River|MP|-25.33|31.01
Barberton|MP|-25.786|31.053
Hazyview|MP|-25.05|31.13
Mahikeng|NW|-25.856|25.6403
Rustenburg|NW|-25.6676|27.2421
Potchefstroom|NW|-26.7145|27.097
Klerksdorp|NW|-26.8521|26.6667
Brits|NW|-25.635|27.78
Lichtenburg|NW|-26.15|26.16
Mogwase|NW|-25.25|27.22
Vryburg|NW|-26.95|24.73
Kimberley|NC|-28.7282|24.7499
Upington|NC|-28.4478|21.2561
Springbok|NC|-29.664|17.886
Kuruman|NC|-27.4528|23.4325
De Aar|NC|-30.649|24.012
Kathu|NC|-27.696|23.048
Calvinia|NC|-31.47|19.776
Port Nolloth|NC|-29.25|16.867
Postmasburg|NC|-28.33|23.067`.split('\n').map(l => { const [n, p, a, b] = l.split('|'); return { n, p, lat: +a, lng: +b }; });;
