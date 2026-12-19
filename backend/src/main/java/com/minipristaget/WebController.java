package com.minipristaget;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/** @author Robert Andersson Kopler */
@Controller
public class WebController {

    @Autowired
    private TrafikverketService trafikverketService;

    @Autowired
    private GroqChatService groqChatService;

    @Autowired
    private TrainLayoutService trainLayoutService;

    private final ObjectMapper mapper = new ObjectMapper();

    private static final int CHAT_RATE_LIMIT = 10;
    private static final long CHAT_WINDOW_MS  = 60_000L;
    private final ConcurrentHashMap<String, Deque<Long>> chatTimestamps = new ConcurrentHashMap<>();

    // ── Startsida ─────────────────────────────────────────────────
    @GetMapping("/")
    public String index(Model model, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        response.setHeader("Pragma", "no-cache");
        response.setHeader("Expires", "0");
        model.addAttribute("form", new SearchFormRequest());
        // Till uppstartsskärmen: versionerna finns direkt i sidan, så de raderna behöver
        // inte vänta på /api/splash (som frågar Trafikverket och kan dröja).
        model.addAttribute("javaVersion", System.getProperty("java.version"));
        model.addAttribute("javaVendor", System.getProperty("java.vendor"));
        model.addAttribute("springBoot", org.springframework.boot.SpringBootVersion.getVersion());
        model.addAttribute("groqModel", groqChatService.modelName());
        return "index";
    }

    // ── Stationsautocomplete ──────────────────────────────────────
    @GetMapping("/api/stations")
    @ResponseBody
    public ResponseEntity<?> stations(@RequestParam(defaultValue = "") String q) {
        if (q.length() < 2) return ResponseEntity.ok(List.of());
        try {
            String lower = q.toLowerCase();
            List<Map<String,String>> matches = trafikverketService.getAllStations().stream()
                .filter(s -> s.getName().toLowerCase().contains(lower))
                .sorted((a, b) -> {
                    boolean aStarts = a.getName().toLowerCase().startsWith(lower);
                    boolean bStarts = b.getName().toLowerCase().startsWith(lower);
                    if (aStarts && !bStarts) return -1;
                    if (!aStarts && bStarts) return 1;
                    return a.getName().compareTo(b.getName());
                })
                .limit(8)
                .map(s -> Map.of("name", s.getName()))
                .collect(Collectors.toList());
            // Alias först: "Kastrup" → Copenhagen Airport, "København" → Köpenhamn H
            List<Map<String,String>> ut = new java.util.ArrayList<>();
            for (String n : TrafikverketService.aliasSuggestions(q)) ut.add(Map.of("name", n));
            for (Map<String,String> m : matches) if (!ut.contains(m) && ut.size() < 8) ut.add(m);
            return ResponseEntity.ok(ut);
        } catch (Exception e) {
            return ResponseEntity.ok(List.of());
        }
    }

    // ── Tågets stopp längs resan (chattens resekarta) ─────────────
    // train=177&date=2026-09-29&from=Stockholm C&to=Göteborg C → stoppen i ordning, bara
    // resenärens del. Tom lista när tåget inte går att slå upp — kartan faller då tillbaka
    // på start, byten och mål.
    @GetMapping("/api/train-stops")
    @ResponseBody
    public ResponseEntity<?> trainStops(@RequestParam String train,
                                        @RequestParam(defaultValue = "") String date,
                                        @RequestParam(defaultValue = "") String from,
                                        @RequestParam(defaultValue = "") String to) {
        List<TrafikverketService.Stopp> del = TrafikverketService.delstracka(
            trafikverketService.getStopp(train, parseDate(date), from), from, to);
        TrainStation mal = null;
        try {
            if (!to.isBlank()) mal = trafikverketService.findStationByName(to).orElse(null);
        } catch (Exception e) { /* stationslistan gick inte att hämta — stoppen visas som de är */ }
        return ResponseEntity.ok(TrafikverketService.medMal(del, from, mal));
    }

    // ── Antal stopp på vägen för hela avgångslistan ───────────────
    // trains=177,429,2027 → {"177":18,"429":4}. Avgångskorten skriver "4 stopp · inget byte"
    // i stället för "direkt", som lästes som non-stop. En enda fråga mot Trafikverket.
    @GetMapping("/api/stop-counts")
    @ResponseBody
    public ResponseEntity<?> stopCounts(@RequestParam(defaultValue = "") String trains,
                                        @RequestParam(defaultValue = "") String date,
                                        @RequestParam(defaultValue = "") String from,
                                        @RequestParam(defaultValue = "") String to) {
        List<String> lista = java.util.Arrays.asList(trains.split(","));
        return ResponseEntity.ok(trafikverketService.getStoppAntal(lista, parseDate(date), from, to));
    }

    // ── Koordinater för stationer (chattens resekarta) ────────────
    // names = "Stockholm C|Linköping C|Kalmar C". Okända namn hoppas över i stället för att
    // fälla hela svaret — kartan ritar det som finns.
    @GetMapping("/api/station-coords")
    @ResponseBody
    public ResponseEntity<?> stationCoords(@RequestParam(defaultValue = "") String names) {
        List<Map<String, Object>> ut = new java.util.ArrayList<>();
        for (String namn : names.split("\\|")) {
            if (namn.isBlank() || ut.size() >= 6) continue;
            try {
                trafikverketService.findStationByName(namn.trim()).ifPresent(s ->
                    ut.add(Map.of("name", s.getName(), "lat", s.getLat(), "lon", s.getLon())));
            } catch (Exception e) { /* stationslistan gick inte att hämta — tom karta */ }
        }
        return ResponseEntity.ok(ut);
    }

    // ── Närmaste station via GPS-koordinater (AJAX) ───────────────
    @GetMapping("/nearest-station")
    @ResponseBody
    public ResponseEntity<?> nearestStation(@RequestParam double lat, @RequestParam double lon) {
        try {
            Optional<TrainStation> station = trafikverketService.findNearestStation(lat, lon);
            if (station.isPresent()) {
                return ResponseEntity.ok(Map.of(
                    "name",      station.get().getName(),
                    "signature", station.get().getSignature()
                ));
            }
            return ResponseEntity.ok(Map.of("name", "", "signature", ""));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    // ── Sök avgångar ─────────────────────────────────────────────
    @PostMapping("/search")
    public String search(@ModelAttribute("form") SearchFormRequest form, Model model) {
        model.addAttribute("form", form);

        if (form.getFrom().isBlank()) {
            model.addAttribute("error", "Ange en startstation.");
            return "index";
        }

        try {
            Optional<TrainStation> fromStation = trafikverketService.findStationByName(form.getFrom());
            if (fromStation.isEmpty()) {
                model.addAttribute("error", "Hittade ingen station för: " + form.getFrom());
                return "index";
            }

            LocalDate date = parseDate(form.getDate());
            List<TrainDeparture> departures = trafikverketService.getDepartures(
                fromStation.get().getSignature(), form.getTo(), date);

            model.addAttribute("departures",   departures);
            model.addAttribute("fromName",     fromStation.get().getName());
            model.addAttribute("toName",       form.getTo().isBlank() ? "Alla destinationer" : form.getTo());
            model.addAttribute("date",         date.toString());

            if ("tur".equals(form.getTripType()) && !form.getTo().isBlank() && !form.getReturnDate().isBlank()) {
                Optional<TrainStation> toStation = trafikverketService.findStationByName(form.getTo());
                if (toStation.isPresent()) {
                    LocalDate returnDate = parseDate(form.getReturnDate());
                    List<TrainDeparture> returnDepartures = trafikverketService.getDepartures(
                        toStation.get().getSignature(), form.getFrom(), returnDate);
                    model.addAttribute("returnDepartures", returnDepartures);
                    model.addAttribute("returnDate",       returnDate.toString());
                    model.addAttribute("returnFromName",   toStation.get().getName());
                }
            }

        } catch (Exception e) {
            model.addAttribute("error", "Kunde inte hämta avgångar: " + e.getMessage());
            return "index";
        }

        return "results";
    }

    // ── JSON API för AJAX-sökning (inga sidnavigering) ───────────
    @PostMapping("/api/search")
    @ResponseBody
    public ResponseEntity<?> apiSearch(@RequestBody SearchFormRequest form) {
        if (form.getFrom() == null || form.getFrom().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Ange en startstation."));
        }
        try {
            Optional<TrainStation> fromStation = trafikverketService.findStationByName(form.getFrom());
            if (fromStation.isEmpty()) {
                return ResponseEntity.badRequest().body(
                    Map.of("error", "Hittade ingen station för: " + form.getFrom()));
            }
            LocalDate date = parseDate(form.getDate());
            List<TrainDeparture> departures = trafikverketService.getDepartures(
                fromStation.get().getSignature(), form.getTo(), date);

            // If no trains left today, automatically show tomorrow's departures
            boolean autoTomorrow = false;
            if (departures.isEmpty() && date.equals(LocalDate.now(ZoneId.of("Europe/Stockholm")))) {
                date = date.plusDays(1);
                departures = trafikverketService.getDepartures(
                    fromStation.get().getSignature(), form.getTo(), date);
                autoTomorrow = true;
            }

            java.util.Map<String, Object> result = new java.util.LinkedHashMap<>();
            result.put("fromName",     fromStation.get().getName());
            result.put("toName",       (form.getTo() == null || form.getTo().isBlank())
                                           ? "Alla destinationer" : form.getTo());
            result.put("date",         date.toString());
            result.put("autoTomorrow", autoTomorrow);
            result.put("departures",   departures);

            if ("tur".equals(form.getTripType())
                    && form.getTo() != null && !form.getTo().isBlank()
                    && form.getReturnDate() != null && !form.getReturnDate().isBlank()) {
                Optional<TrainStation> toStation = trafikverketService.findStationByName(form.getTo());
                if (toStation.isPresent()) {
                    LocalDate returnDate = parseDate(form.getReturnDate());
                    List<TrainDeparture> returnDeps = trafikverketService.getDepartures(
                        toStation.get().getSignature(), form.getFrom(), returnDate);
                    result.put("returnFromName",   toStation.get().getName());
                    result.put("returnDate",       returnDate.toString());
                    result.put("returnDepartures", returnDeps);
                }
            }
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(
                Map.of("error", "Kunde inte hämta avgångar: " + e.getMessage()));
        }
    }

    @PostMapping("/api/chat")
    @ResponseBody
    public ResponseEntity<?> chat(@RequestBody Map<String, Object> req, HttpServletRequest httpReq) {
        String ip = ClientIp.of(httpReq);

        long now = System.currentTimeMillis();
        Deque<Long> times = chatTimestamps.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > CHAT_WINDOW_MS) times.pollFirst();
            if (times.size() >= CHAT_RATE_LIMIT)
                return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                        .body(Map.of("error", "För många frågor — vänta en minut och försök igen."));
            times.addLast(now);
        }

        if (!groqChatService.isConfigured())
            return ResponseEntity.ok(Map.of("reply", "AI-assistenten är inte konfigurerad ännu."));

        try {
            List<Map<String, String>> messages = cleanMessages(req.get("messages"));
            String context = withLayoutContext(req);
            if (messages.isEmpty())
                return ResponseEntity.ok(Map.of("reply", "Inga meddelanden."));
            return ResponseEntity.ok(Map.of("reply", groqChatService.chat(messages, context)));
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping(value = "/api/chat/stream", produces = "text/event-stream")
    @ResponseBody
    public ResponseEntity<StreamingResponseBody> chatStream(@RequestBody Map<String, Object> req, HttpServletRequest httpReq) {
        String ip = ClientIp.of(httpReq);
        long now = System.currentTimeMillis();
        Deque<Long> times = chatTimestamps.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > CHAT_WINDOW_MS) times.pollFirst();
            if (times.size() >= CHAT_RATE_LIMIT)
                return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).build();
            times.addLast(now);
        }
        List<Map<String, String>> messages = cleanMessages(req.get("messages"));
        String context = withLayoutContext(req);

        StreamingResponseBody body = outputStream -> {
            if (messages.isEmpty()) {
                outputStream.write(("data: " + mapper.writeValueAsString("Inga meddelanden.") + "\n\n"
                        + "data: [DONE]\n\n").getBytes(StandardCharsets.UTF_8));
                outputStream.flush();
                return;
            }
            try (InputStream is = groqChatService.chatStream(messages, context);
                 BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (!line.startsWith("data: ")) continue;
                    String data = line.substring(6).trim();
                    if ("[DONE]".equals(data)) break;
                    try {
                        JsonNode node = mapper.readTree(data);
                        String token = node.at("/choices/0/delta/content").asString("");
                        if (!token.isEmpty()) {
                            outputStream.write(("data: " + mapper.writeValueAsString(token) + "\n\n")
                                    .getBytes(StandardCharsets.UTF_8));
                            outputStream.flush();
                        }
                    } catch (Exception ignored) {}
                }
            } catch (Exception e) {
                outputStream.write(("data: " + mapper.writeValueAsString("[ERR]" + e.getMessage()) + "\n\n")
                        .getBytes(StandardCharsets.UTF_8));
                outputStream.flush();
            }
            outputStream.write("data: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            outputStream.flush();
        };

        return ResponseEntity.ok()
                .header("Content-Type", "text/event-stream; charset=UTF-8")
                .header("Cache-Control", "no-cache")
                .header("X-Accel-Buffering", "no")
                .body(body);
    }

    /** Vagnsskissen som JSON — platskartan och skissen i chatten läser samma källa. */
    @CrossOrigin
    @GetMapping("/api/train-layout")
    @ResponseBody
    public ResponseEntity<?> trainLayout(@RequestParam(required = false) String layout,
                                         @RequestParam(required = false) String format) {
        if (layout == null || layout.isBlank())
            return ResponseEntity.ok(Map.of("layouts", trainLayoutService.allIds()));
        TrainLayoutService.Layout l = trainLayoutService.getLayout(layout);
        if (l == null)
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Okänd vagnsskiss: " + layout));
        // ?format=text ger exakt den text AI:n får se — gör det möjligt att granska källan
        // bakom ett svar utan att gissa vad som låg i prompten.
        if ("text".equalsIgnoreCase(format))
            return ResponseEntity.ok()
                    .header("Content-Type", "text/plain; charset=UTF-8")
                    .body(trainLayoutService.describeForPrompt(layout));
        return ResponseEntity.ok(l);
    }

    /**
     * Lägger vagnsskissen och ev. vald plats till chattkontexten, så att AI:n svarar på
     * "var finns toaletten?" och "ligger min plats nära bistron?" med räknade siffror ur
     * skissen i stället för allmänt tal om att det finns toaletter ombord.
     */
    // Taken för det klienten skickar till AI:n. Utan dem kunde ett skript skicka megabyte per
    // anrop, och tio anrop i minuten räckte då för att tömma Groq-kvoten för alla besökare.
    // Ett heldygns sökresultat är ~80 tecken per avgång, så 20 000 rymmer ~250 avgångar.
    static final int MAX_MESSAGE_CHARS = 4_000;
    static final int MAX_CONTEXT_CHARS = 20_000;

    /**
     * Bara {@code user}- och {@code assistant}-meddelanden med text släpps igenom. Roller
     * tas inte från klienten: ett eget {@code system}-meddelande hade annars kunnat skriva
     * över systemprompten och göra tågassistenten till en gratis allmän chattbot.
     */
    static List<Map<String, String>> cleanMessages(Object raw) {
        if (!(raw instanceof List<?> list)) return List.of();
        List<Map<String, String>> out = new java.util.ArrayList<>();
        for (Object o : list) {
            if (!(o instanceof Map<?, ?> m)) continue;
            Object role = m.get("role");
            Object content = m.get("content");
            if (!("user".equals(role) || "assistant".equals(role))) continue;
            if (!(content instanceof String text) || text.isBlank()) continue;
            if (text.length() > MAX_MESSAGE_CHARS) text = text.substring(0, MAX_MESSAGE_CHARS);
            out.add(Map.of("role", (String) role, "content", text));
        }
        return out;
    }

    private String withLayoutContext(Map<String, Object> req) {
        String context = req.get("context") instanceof String s ? s : "";
        if (context.length() > MAX_CONTEXT_CHARS) context = context.substring(0, MAX_CONTEXT_CHARS);
        String layoutId = req.get("layout") instanceof String s ? s : null;
        String seat = req.get("seat") instanceof String s ? s : null;
        if (layoutId == null || !trainLayoutService.hasLayout(layoutId)) return context;

        StringBuilder sb = new StringBuilder(context == null ? "" : context);
        if (sb.length() > 0) sb.append("\n\n");
        sb.append(trainLayoutService.describeForPrompt(layoutId));
        String seatFacts = trainLayoutService.seatFactsFromCode(layoutId, seat);
        if (!seatFacts.isBlank()) sb.append("\n").append(seatFacts);

        // Tillgängligheten bor i platskartan (klienten), inte här — listan skickas därför med
        // frågan. Prompten får bara rekommendera platser ur den listan.
        String freeSeats = req.get("freeSeats") instanceof String s ? s.trim() : "";
        if (!freeSeats.isBlank()) {
            if (freeSeats.length() > 600) freeSeats = freeSeats.substring(0, 600);
            sb.append("\n").append(freeSeats)
              .append("\nFöreslå BARA platser ur den listan, och nämn vagn + platsnummer.\n");
        }
        return sb.toString();
    }

    private LocalDate parseDate(String dateStr) {
        try {
            return LocalDate.parse(dateStr);
        } catch (Exception e) {
            return LocalDate.now();
        }
    }
}
