package com.minipristaget;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tester för avgångskvaliteten: restid ur riktig ankomst, ihopparning på tågnummer och
 * stationsuppslaget. Tidsformatet är Trafikverkets eget (ISO med offset).
 *
 * @author Robert Andersson Kopler
 */
class TrafikverketServiceTest {

    // --- travelMinutes ---

    @Test
    void restidenRaknasUrRiktigAnkomst() {
        // SJ Regional 163 Stockholm C 07:14 → Göteborg C: ingen snabbtågsgissning
        assertThat(TrafikverketService.travelMinutes(
            "2026-09-28T07:14:00.000+02:00", "2026-09-28T11:52:00.000+02:00")).isEqualTo(278);
    }

    @Test
    void ankomstEfterMidnattGerRattRestid() {
        assertThat(TrafikverketService.travelMinutes(
            "2026-09-28T22:30:00.000+02:00", "2026-09-29T01:10:00.000+02:00")).isEqualTo(160);
    }

    @Test
    void ankomstForeAvgangenBetyderAttTagetInteGarDit() {
        // Samma tågnummer var vid målet INNAN det gick härifrån — fel riktning
        assertThat(TrafikverketService.travelMinutes(
            "2026-09-28T09:00:00.000+02:00", "2026-09-28T08:00:00.000+02:00")).isNull();
    }

    @Test
    void saknadAnkomstBetyderAttTagetInteStannarVidMalet() {
        assertThat(TrafikverketService.travelMinutes("2026-09-28T09:00:00.000+02:00", null)).isNull();
        assertThat(TrafikverketService.travelMinutes("2026-09-28T09:00:00.000+02:00", "")).isNull();
    }

    // --- arrivalsByTrain ---

    @Test
    void allaAnkomsterPerTagnummerSparas() throws Exception {
        JsonNode json = new ObjectMapper().readTree("""
            [ {"AdvertisedTrainIdent":"2027","AdvertisedTimeAtLocation":"2026-09-28T12:55:00.000+02:00",
               "EstimatedTimeAtLocation":"2026-09-28T13:05:00.000+02:00"},
              {"AdvertisedTrainIdent":"427", "AdvertisedTimeAtLocation":"2026-09-28T12:20:00.000+02:00"},
              {"AdvertisedTrainIdent":"2027","AdvertisedTimeAtLocation":"2026-09-29T02:00:00.000+02:00"},
              {"AdvertisedTrainIdent":"",    "AdvertisedTimeAtLocation":"2026-09-28T13:00:00.000+02:00"} ]
            """);
        Map<String, List<TrafikverketService.Ankomst>> map = TrafikverketService.arrivalsByTrain(json);
        assertThat(map).hasSize(2);
        assertThat(map.get("2027")).hasSize(2);
        // Den beräknade tiden följer med — den visar förseningen vid målet
        assertThat(map.get("2027").get(0).beraknad()).isEqualTo("2026-09-28T13:05:00.000+02:00");
    }

    private static TrafikverketService.Ankomst ank(String planerad) {
        return new TrafikverketService.Ankomst(planerad, "");
    }

    @Test
    void gardagensTurForeAvgangenKastarInteTaget() {
        // Uppmätt 2026-09-28, tåg 451 Stockholm C 21:22: framme i Göteborg C 01:47 natten FÖRE
        // (gårdagens tur) och 00:47 natten efter. Bara den senare hör till avgången.
        List<TrafikverketService.Ankomst> ankomster =
            List.of(ank("2026-09-28T01:47:00.000+02:00"), ank("2026-09-29T00:47:00.000+02:00"));
        assertThat(TrafikverketService.firstArrivalAfter("2026-09-28T21:22:00.000+02:00", ankomster).planerad())
            .isEqualTo("2026-09-29T00:47:00.000+02:00");
    }

    @Test
    void morgondagensAnkomstHorInteTillDagensAvgang() {
        // Tåg 2026 Göteborg 07:24 saknade sin ankomst 2026-12-21: nästa dags gav 27 h 34 min
        assertThat(TrafikverketService.firstArrivalAfter("2026-12-21T07:24:00.000+01:00",
            List.of(ank("2026-12-22T10:58:00.000+01:00")))).isNull();
    }

    @Test
    void sistaKandaStoppetAnvandsNarAnkomstenSaknas() throws Exception {
        // Tåg 2046 gick via Karlstad och passerade midnatt. Natten före står samma nummer också.
        JsonNode rader = new ObjectMapper().readTree("""
            [ {"AdvertisedTrainIdent":"2046","LocationSignature":"Flb","AdvertisedTimeAtLocation":"2026-12-21T00:15:00.000+01:00"},
              {"AdvertisedTrainIdent":"2046","LocationSignature":"K",  "AdvertisedTimeAtLocation":"2026-12-21T23:24:00.000+01:00"},
              {"AdvertisedTrainIdent":"2046","LocationSignature":"Flb","AdvertisedTimeAtLocation":"2026-12-22T00:15:00.000+01:00"},
              {"AdvertisedTrainIdent":"2046","LocationSignature":"Okänd","AdvertisedTimeAtLocation":"2026-12-22T00:20:00.000+01:00"},
              {"AdvertisedTrainIdent":"2036","LocationSignature":"K",  "AdvertisedTimeAtLocation":"2026-12-22T01:00:00.000+01:00"} ]
            """);
        var kanda = java.util.Set.of("FLB", "K");
        assertThat(TrafikverketService.sistaStopp(rader, "2046", "2026-12-21T17:54:00.000+01:00", kanda))
            .isEqualTo(new TrafikverketService.SistaStopp("FLB", 381));
        assertThat(TrafikverketService.sistaStopp(rader, "999", "2026-12-21T17:54:00.000+01:00", kanda)).isNull();
    }

    @Test
    void ingenAnkomstEfterAvgangenGerNull() {
        assertThat(TrafikverketService.firstArrivalAfter("2026-09-28T21:22:00.000+02:00",
            List.of(ank("2026-09-28T01:47:00.000+02:00")))).isNull();
        assertThat(TrafikverketService.firstArrivalAfter("2026-09-28T21:22:00.000+02:00", null)).isNull();
    }

    // --- byten ---

    private static TrafikverketService.Leg leg(String id, String dep, String arr) {
        return new TrafikverketService.Leg(id, "2026-09-28T" + dep + ":00.000+02:00",
            "2026-09-28T" + arr + ":00.000+02:00", null, ank("2026-09-28T" + arr + ":00.000+02:00"));
    }

    @Test
    void bytetValjerTagetSomArFrammeForst() {
        var forsta = List.of(leg("10", "08:00", "10:00"));
        var andra = List.of(
            leg("20", "10:03", "11:00"),   // för kort bytestid (3 min)
            leg("21", "10:15", "12:30"),
            leg("22", "10:40", "12:00"),   // senare avgång men FRAMME först
            leg("23", "13:00", "14:00"));  // för lång väntan (180 min)
        var c = TrafikverketService.connect(forsta, andra, java.util.Set.of());
        assertThat(c).hasSize(1);
        assertThat(c.get(0).second().trainId()).isEqualTo("22");
    }

    @Test
    void direkttagOchSammaTagnummerBlirInteByte() {
        var forsta = List.of(leg("10", "08:00", "10:00"), leg("11", "08:30", "10:20"));
        var andra = List.of(leg("11", "10:30", "12:00"), leg("30", "10:40", "12:10"));
        // 10 går redan direkt till målet; 11 får inte "byta" till sig själv
        var c = TrafikverketService.connect(forsta, andra, java.util.Set.of("10"));
        assertThat(c).hasSize(1);
        assertThat(c.get(0).first().trainId()).isEqualTo("11");
        assertThat(c.get(0).second().trainId()).isEqualTo("30");
    }

    @Test
    void paretoTarBortResorSomSlasAvEnSenareAvgang() {
        var a = new TrafikverketService.Connection(leg("1", "07:00", "09:00"), leg("9", "09:30", "12:00"));
        var b = new TrafikverketService.Connection(leg("2", "08:00", "09:20"), leg("9", "09:30", "12:00"));
        var c = new TrafikverketService.Connection(leg("3", "08:30", "10:00"), leg("8", "10:10", "13:00"));
        var kvar = TrafikverketService.pareto(List.of(a, b, c));
        // a avgår tidigare än b men är framme samtidigt → bort. c är framme senare men avgår senare → kvar.
        assertThat(kvar).containsExactly(b, c);
    }

    @Test
    void bytesstationMaste_liggaPaVagen() {
        TrainStation sthlm  = new TrainStation("Cst", "Stockholm C", 59.33, 18.06);
        TrainStation kalmar = new TrainStation("Kac", "Kalmar C",    56.66, 16.36);
        TrainStation nassjo = new TrainStation("N",   "Nässjö C",    57.65, 14.69);
        TrainStation linkop = new TrainStation("Lp",  "Linköping C", 58.42, 15.62);
        TrainStation umea   = new TrainStation("Umc", "Umeå C",      63.83, 20.26);
        var hubs = TrafikverketService.chooseHubs(sthlm, kalmar, List.of(nassjo, linkop, umea, sthlm), 3);
        assertThat(hubs).extracting(TrainStation::getSignature).containsExactly("Lp", "N");
    }

    @Test
    void tomtSvarGerTomKarta() {
        assertThat(TrafikverketService.arrivalsByTrain(null)).isEmpty();
    }

    // --- bestMatch ---

    private static final List<TrainStation> STATIONER = List.of(
        new TrainStation("Or",  "Göteborg Olskroken", 57.7, 12.0),
        new TrainStation("Sän", "Göteborg Sävenäs",   57.7, 12.0),
        new TrainStation("G",   "Göteborg C",         57.7, 11.97),
        new TrainStation("Cst", "Stockholm C",        59.33, 18.06));

    @Test
    void stadensNamnGerCentralstationen() {
        assertThat(TrafikverketService.bestMatch(STATIONER, "Göteborg").map(TrainStation::getSignature))
            .contains("G");
    }

    @Test
    void exaktNamnVinnerOavsettOrdning() {
        assertThat(TrafikverketService.bestMatch(STATIONER, "göteborg sävenäs").map(TrainStation::getSignature))
            .contains("Sän");
    }

    @Test
    void delAvNamnFallerTillbakaPaInnehaller() {
        assertThat(TrafikverketService.bestMatch(STATIONER, "stockh").map(TrainStation::getSignature))
            .contains("Cst");
    }

    @Test
    void tvaBytenForlangerResanMedTagetSomArFrammeForst() {
        // Göteborg → Stockholm → Sundsvall → Umeå: tre tåg, två byten
        var forstaTva = List.of(new TrafikverketService.Connection(
            leg("420", "05:11", "08:20"), leg("570", "08:40", "12:10")));
        var sista = List.of(
            leg("570", "12:30", "15:00"),   // samma tåg som redan är med — inget byte
            leg("7442", "12:20", "15:40"),
            leg("7444", "12:50", "15:10"),  // senare avgång, men framme först
            leg("7446", "16:00", "18:00")); // över två timmars väntan
        var resor = TrafikverketService.extend(forstaTva, sista);
        assertThat(resor).hasSize(1);
        assertThat(resor.get(0).legs()).extracting(TrafikverketService.Leg::trainId)
            .containsExactly("420", "570", "7444");
        assertThat(resor.get(0).last().trainId()).isEqualTo("7444");
    }

    @Test
    void resaUtanAnslutningTasBort() {
        var forstaTva = List.of(new TrafikverketService.Connection(
            leg("1", "05:00", "07:00"), leg("2", "07:10", "09:00")));
        assertThat(TrafikverketService.extend(forstaTva, List.of(leg("3", "08:00", "10:00")))).isEmpty();
    }

    // --- alias och stationssuffix ---

    private static final List<TrainStation> MED_DANMARK = List.of(
        new TrainStation("Dk.kh", "Köpenhamn H", 55.67, 12.56),
        new TrainStation("Dk.kas", "Copenhagen Airport", 55.63, 12.65),
        new TrainStation("Köp", "Köping", 59.51, 15.99),
        new TrainStation("Thn", "Trollhättan", 58.28, 12.29));

    @Test
    void kastrupOchKobenhavnHittarRattStation() {
        assertThat(TrafikverketService.bestMatch(MED_DANMARK, "Kastrup").map(TrainStation::getName))
            .contains("Copenhagen Airport");
        assertThat(TrafikverketService.bestMatch(MED_DANMARK, "København").map(TrainStation::getName))
            .contains("Köpenhamn H");
        assertThat(TrafikverketService.bestMatch(MED_DANMARK, "Copenhagen").map(TrainStation::getName))
            .contains("Köpenhamn H");
    }

    @Test
    void stationssuffixForMycketProvasUtan() {
        // Trafikverket heter "Trollhättan" — "Trollhättan C" gav "Hittade ingen station"
        assertThat(TrafikverketService.bestMatch(MED_DANMARK, "Trollhättan C").map(TrainStation::getName))
            .contains("Trollhättan");
    }

    @Test
    void aliasForslagKraverTreTecken() {
        assertThat(TrafikverketService.aliasSuggestions("Ka")).isEmpty();
        assertThat(TrafikverketService.aliasSuggestions("Kas")).containsExactly("Copenhagen Airport");
    }

    // --- tågets stopp (chattens resekarta) ---

    private static final Map<String, TrainStation> INDEX = Map.of(
        "CST", new TrainStation("Cst", "Stockholm C", 59.33, 18.06),
        "VÅ",  new TrainStation("Vå", "Västerås C", 59.61, 16.55),
        "ÖR",  new TrainStation("Ör", "Örebro C", 59.27, 15.21),
        "G",   new TrainStation("G", "Göteborg C", 57.71, 11.97));

    @Test
    void ankomstOchAvgangPaSammaStationBlirEttStopp() throws Exception {
        JsonNode anns = new ObjectMapper().readTree("""
            [
              {"LocationSignature":"Cst","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T14:14:00.000+02:00"},
              {"LocationSignature":"Vå","ActivityType":"Ankomst","AdvertisedTimeAtLocation":"2026-09-29T15:08:00.000+02:00"},
              {"LocationSignature":"Vå","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T15:10:00.000+02:00"},
              {"LocationSignature":"Okänd","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T15:30:00.000+02:00"},
              {"LocationSignature":"Ör","ActivityType":"Ankomst","AdvertisedTimeAtLocation":"2026-09-29T16:05:00.000+02:00"},
              {"LocationSignature":"Ör","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T16:08:00.000+02:00"},
              {"LocationSignature":"G","ActivityType":"Ankomst","AdvertisedTimeAtLocation":"2026-09-29T19:30:00.000+02:00"}
            ]""");

        List<TrafikverketService.Stopp> stopp = TrafikverketService.byggStopp(anns, INDEX);

        assertThat(stopp).extracting(TrafikverketService.Stopp::namn)
            .containsExactly("Stockholm C", "Västerås C", "Örebro C", "Göteborg C");  // okänd signatur hoppas över
        assertThat(stopp.get(1).ankomst()).isEqualTo("15:08");
        assertThat(stopp.get(1).avgang()).isEqualTo("15:10");
        assertThat(stopp.get(0).ankomst()).isEmpty();
        assertThat(stopp.get(3).avgang()).isEmpty();
    }

    private static JsonNode rader(String... r) {   // "Cst Ankomst 2026-12-21T00:14"
        var ut = new ObjectMapper().createArrayNode();
        for (String rad : r) {
            String[] d = rad.split(" ");
            ut.addObject().put("AdvertisedTrainIdent", "2046").put("LocationSignature", d[0])
                .put("ActivityType", d[1]).put("AdvertisedTimeAtLocation", d[2] + ":00.000+01:00");
        }
        return ut;
    }

    private static List<String> tur(JsonNode anns, String datum, String fran) {
        return TrafikverketService.byggStopp(TrafikverketService.dagensTur(anns, INDEX,
                java.time.LocalDate.parse(datum), fran), INDEX).stream()
            .map(s -> s.namn() + " " + s.ankomst() + "/" + s.avgang()).toList();
    }

    @Test
    void gardagensAnkomstEfterMidnattHamnarInteForst() {
        JsonNode anns = rader("Cst Ankomst 2026-12-21T00:14", "G Avgang 2026-12-21T17:54",
            "Ör Ankomst 2026-12-21T22:04", "Ör Avgang 2026-12-21T22:18", "Cst Ankomst 2026-12-22T00:26");
        assertThat(tur(anns, "2026-12-21", "Göteborg C"))
            .containsExactly("Göteborg C /17:54", "Örebro C 22:04/22:18", "Stockholm C 00:26/");
        assertThat(tur(anns, "2026-12-21", "")).hasSize(3).first().isEqualTo("Göteborg C /17:54");
    }

    @Test
    void morgondagensTurSkriverInteOverDagens() {
        // Dagens ankomst i Stockholm saknas: morgondagens 10:58 får inte lånas in
        JsonNode anns = rader("G Avgang 2026-12-21T07:24", "Ör Avgang 2026-12-21T09:55",
            "G Avgang 2026-12-22T07:20", "Ör Avgang 2026-12-22T09:50", "Cst Ankomst 2026-12-22T10:58");
        assertThat(tur(anns, "2026-12-21", "Göteborg C")).containsExactly("Göteborg C /07:24", "Örebro C /09:55");
    }

    @Test
    void nattagetManKliverPaEfterMidnattArRattTur() {
        JsonNode anns = rader("Vå Avgang 2026-12-21T00:50", "G Ankomst 2026-12-21T06:00",
            "Cst Avgang 2026-12-21T23:00", "Vå Avgang 2026-12-22T00:50", "G Ankomst 2026-12-22T06:05");
        assertThat(tur(anns, "2026-12-21", "Västerås C")).containsExactly("Västerås C /00:50", "Göteborg C 06:00/");
        assertThat(tur(anns, "2026-12-21", "Stockholm C"))
            .containsExactly("Stockholm C /23:00", "Västerås C /00:50", "Göteborg C 06:05/");
    }

    @Test
    void sammaStationTvaGangerDelarInteTuren() {
        JsonNode anns = rader("Cst Avgang 2026-12-21T08:00", "Vå Avgang 2026-12-21T09:00",
            "Ör Avgang 2026-12-21T10:00", "Vå Avgang 2026-12-21T11:00", "G Ankomst 2026-12-21T14:00");
        assertThat(tur(anns, "2026-12-21", "Stockholm C")).hasSize(4).last().isEqualTo("Göteborg C 14:00/");
    }

    @Test
    void maletLaggsTillNarAnkomstenSaknas() {
        var stopp = List.of(new TrafikverketService.Stopp("Göteborg C", "G", 0, 0, "", "12:24"),
            new TrafikverketService.Stopp("Örebro C", "ÖR", 0, 0, "14:58", "14:58"));
        assertThat(TrafikverketService.medMal(stopp, "Göteborg C", INDEX.get("CST")))
            .extracting(TrafikverketService.Stopp::namn).containsExactly("Göteborg C", "Örebro C", "Stockholm C");
        // målet finns redan, påstigningen saknas, eller målet är okänt: oförändrat
        assertThat(TrafikverketService.medMal(stopp, "Göteborg C", INDEX.get("ÖR"))).isSameAs(stopp);
        assertThat(TrafikverketService.medMal(stopp, "Malmö C", INDEX.get("CST"))).isSameAs(stopp);
        assertThat(TrafikverketService.medMal(stopp, "Göteborg C", null)).isSameAs(stopp);
    }

    @Test
    void delstrackanKlipperUtResenarensDel() {
        var alla = List.of(
            new TrafikverketService.Stopp("Stockholm C", "Cst", 0, 0, "", "14:14"),
            new TrafikverketService.Stopp("Västerås C", "Vå", 0, 0, "15:08", "15:10"),
            new TrafikverketService.Stopp("Örebro C", "Ör", 0, 0, "16:05", "16:08"),
            new TrafikverketService.Stopp("Göteborg C", "G", 0, 0, "19:30", ""));
        assertThat(TrafikverketService.delstracka(alla, "Västerås C", "Örebro C"))
            .extracting(TrafikverketService.Stopp::namn).containsExactly("Västerås C", "Örebro C");
        // stadsnamn utan "C" matchar centralstationen
        assertThat(TrafikverketService.delstracka(alla, "Stockholm", "Göteborg")).hasSize(4);
        // okänt mål: hellre hela vägen än en tom karta
        assertThat(TrafikverketService.delstracka(alla, "Stockholm C", "Malmö C")).hasSize(4);
    }

    @Test
    void stoppenRaknasPerTagMellanResenarensStationer() throws Exception {
        // X2000 437 Stockholm → Örebro → Göteborg (1 stopp på vägen) och regionaltåget 177 som
        // stannar i Västerås och Örebro (2). Tåg 999 går inte till Göteborg: inget tal alls.
        JsonNode anns = new ObjectMapper().readTree("""
            [
              {"AdvertisedTrainIdent":"437","LocationSignature":"Cst","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T14:16:00.000+02:00"},
              {"AdvertisedTrainIdent":"177","LocationSignature":"Cst","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T14:14:00.000+02:00"},
              {"AdvertisedTrainIdent":"177","LocationSignature":"Vå","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T15:11:00.000+02:00"},
              {"AdvertisedTrainIdent":"437","LocationSignature":"Ör","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T15:40:00.000+02:00"},
              {"AdvertisedTrainIdent":"177","LocationSignature":"Ör","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T16:32:00.000+02:00"},
              {"AdvertisedTrainIdent":"437","LocationSignature":"G","ActivityType":"Ankomst","AdvertisedTimeAtLocation":"2026-09-29T17:27:00.000+02:00"},
              {"AdvertisedTrainIdent":"177","LocationSignature":"G","ActivityType":"Ankomst","AdvertisedTimeAtLocation":"2026-09-29T19:30:00.000+02:00"},
              {"AdvertisedTrainIdent":"999","LocationSignature":"Cst","ActivityType":"Avgang","AdvertisedTimeAtLocation":"2026-09-29T09:00:00.000+02:00"},
              {"AdvertisedTrainIdent":"999","LocationSignature":"Vå","ActivityType":"Ankomst","AdvertisedTimeAtLocation":"2026-09-29T10:00:00.000+02:00"}
            ]""");

        Map<String, Integer> antal = TrafikverketService.raknaStopp(anns, INDEX,
            java.time.LocalDate.parse("2026-09-29"), "Stockholm C", "Göteborg C");

        assertThat(antal).containsEntry("437", 1).containsEntry("177", 2).doesNotContainKey("999");
    }

    // --- trafikläget till uppstartsskärmen ---

    @Test
    void trafiklagetRaknarTagBolagPunktlighetOchInstallda() throws Exception {
        java.time.ZonedDateTime nu = java.time.ZonedDateTime.parse("2026-09-29T10:00:00+02:00");
        JsonNode anns = new ObjectMapper().readTree("""
            [
              {"AdvertisedTrainIdent":"421","TrainOwner":"SJ","AdvertisedTimeAtLocation":"2026-09-29T09:50:00.000+02:00",
               "TimeAtLocation":"2026-09-29T09:53:00.000+02:00"},
              {"AdvertisedTrainIdent":"421","TrainOwner":"SJ","AdvertisedTimeAtLocation":"2026-09-29T10:20:00.000+02:00"},
              {"AdvertisedTrainIdent":"1055","TrainOwner":"SKANE","AdvertisedTimeAtLocation":"2026-09-29T09:40:00.000+02:00",
               "TimeAtLocation":"2026-09-29T09:52:00.000+02:00"},
              {"AdvertisedTrainIdent":"77","TrainOwner":"MTR","AdvertisedTimeAtLocation":"2026-09-29T10:50:00.000+02:00"},
              {"AdvertisedTrainIdent":"99","TrainOwner":"SJ","AdvertisedTimeAtLocation":"2026-09-29T10:05:00.000+02:00","Canceled":true}
            ]""");

        TrafikverketService.TrafikLage t = TrafikverketService.summeraTrafik(anns, nu);

        assertThat(t.tagITrafik()).isEqualTo(2);          // 421 och 1055; 77 går om 50 min, 99 inställt
        assertThat(t.bolag()).isEqualTo(2);               // SJ, SKANE
        assertThat(t.avgangarNastaTimme()).isEqualTo(2);  // 10:20 och 10:50
        assertThat(t.avgangnaSenaste()).isEqualTo(2);
        assertThat(t.iTid()).isEqualTo(1);                // +3 min i tid, +12 min försenad
        assertThat(t.punktlighetProcent()).isEqualTo(50);
        assertThat(t.installda()).isEqualTo(1);
    }
}
