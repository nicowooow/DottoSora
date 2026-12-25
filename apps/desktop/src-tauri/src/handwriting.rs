// Pasa a texto lo escrito a mano, con el reconocedor que ya trae Windows.
// No sale nada del equipo: funciona sin internet.

/// Cada trazo es una lista de puntos [x, y]. Devuelve lo que puede poner, de
/// más a menos probable; vacío = no parece letra.
#[tauri::command]
pub async fn handwriting_to_text(strokes: Vec<Vec<[f32; 2]>>) -> Result<Vec<String>, String> {
  tauri::async_runtime::spawn_blocking(move || recognize(&strokes))
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
fn recognize(_strokes: &[Vec<[f32; 2]>]) -> Result<Vec<String>, String> {
  Err("solo en Windows".into())
}

#[cfg(windows)]
fn recognize(strokes: &[Vec<[f32; 2]>]) -> Result<Vec<String>, String> {
  windows_ink::recognize(strokes).map_err(|e| e.message())
}

#[cfg(windows)]
mod windows_ink {
  use windows::Foundation::{Point, Rect};
  use windows::UI::Input::Inking::{
    InkRecognitionTarget, InkRecognizerContainer, InkStrokeBuilder, InkStrokeContainer,
  };
  use windows::core::Result;
  use windows_collections::IIterable;

  pub fn recognize(strokes: &[Vec<[f32; 2]>]) -> Result<Vec<String>> {
    let recognizer = InkRecognizerContainer::new()?;
    // Primero español, el idioma de la app. Si no está, el de Windows
    for available in recognizer.GetRecognizers()? {
      let name = available.Name()?.to_string().to_lowercase();
      if name.contains("español") || name.contains("spanish") {
        recognizer.SetDefaultRecognizer(&available)?;
        break;
      }
    }

    let builder = InkStrokeBuilder::new()?;
    let ink = InkStrokeContainer::new()?;
    for stroke in strokes.iter().filter(|s| !s.is_empty()) {
      let points: Vec<Point> = stroke.iter().map(|&[x, y]| Point { X: x, Y: y }).collect();
      ink.AddStroke(&builder.CreateStroke(&IIterable::from(points))?)?;
    }

    let mut words: Vec<(Vec<String>, Rect)> = Vec::new();
    for word in recognizer.RecognizeAsync(&ink, InkRecognitionTarget::All)?.join()? {
      let texts = word.GetTextCandidates()?.into_iter().map(|t| t.to_string()).collect();
      words.push((texts, word.BoundingRect()?));
    }
    Ok(join_words(&words))
  }

  /// Une las palabras: a la línea siguiente cuando una empieza por debajo de la
  /// anterior. Con una sola palabra se ofrecen también las otras lecturas.
  fn join_words(words: &[(Vec<String>, Rect)]) -> Vec<String> {
    if let [(texts, _)] = words {
      return texts.iter().take(4).cloned().collect();
    }
    let mut text = String::new();
    let mut previous: Option<&Rect> = None;
    for (texts, area) in words {
      let Some(best) = texts.first() else { continue };
      if let Some(last) = previous {
        let below = area.Y + area.Height / 2.0 > last.Y + last.Height;
        text.push(if below && area.X < last.X + last.Width { '\n' } else { ' ' });
      }
      text.push_str(best);
      previous = Some(area);
    }
    if text.is_empty() { Vec::new() } else { vec![text] }
  }
}

#[cfg(all(test, windows))]
mod tests {
  use super::recognize;

  /// H, O, L, A en palotes, desde (x, y) y de 60 de alto
  fn hola(x: f32, y: f32) -> Vec<Vec<[f32; 2]>> {
    let line = |a: [f32; 2], b: [f32; 2]| -> Vec<[f32; 2]> {
      (0..=10)
        .map(|i| i as f32 / 10.0)
        .map(|t| [x + a[0] + (b[0] - a[0]) * t, y + a[1] + (b[1] - a[1]) * t])
        .collect()
    };
    let circle = (0..=24)
      .map(|i| i as f32 / 24.0 * std::f32::consts::TAU)
      .map(|t| [x + 75.0 - t.sin() * 20.0, y + 30.0 - t.cos() * 30.0])
      .collect();
    let mut l = line([110.0, 0.0], [110.0, 60.0]);
    l.extend(line([110.0, 60.0], [140.0, 60.0]));
    let mut a = line([150.0, 60.0], [170.0, 0.0]);
    a.extend(line([170.0, 0.0], [190.0, 60.0]));
    vec![
      line([0.0, 0.0], [0.0, 60.0]),
      line([40.0, 0.0], [40.0, 60.0]),
      line([0.0, 30.0], [40.0, 30.0]),
      circle,
      l,
      a,
      line([158.0, 38.0], [182.0, 38.0]),
    ]
  }

  #[test]
  fn lee_una_palabra() {
    let found = recognize(&hola(0.0, 0.0)).unwrap();
    assert!(found.iter().any(|t| t.eq_ignore_ascii_case("hola")), "{found:?}");
  }

  #[test]
  fn separa_las_lineas() {
    let mut two = hola(0.0, 0.0);
    two.extend(hola(0.0, 140.0));
    let found = recognize(&two).unwrap();
    assert_eq!(found[0].to_lowercase(), "hola\nhola", "{found:?}");
  }

  #[test]
  fn sin_trazos_no_falla() {
    assert!(recognize(&[]).map_or(true, |t| t.is_empty()));
  }
}
