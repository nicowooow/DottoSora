// ¿Hay una tableta gráfica conectada? La web lo pregunta cuando los trazos le
// llegan como de ratón: sin Windows Ink, la tableta no manda la presión.

/// El programa de la tableta conectada; vacío = no se sabe cuál. None = no hay tableta
#[tauri::command]
pub fn tablet_connected() -> Option<String> {
  devices().into_iter().find_map(|d| program_of(&d)).map(str::to_string)
}

struct Device {
  vendor: u32,
  /// Qué dice ser (HID): página 0x0D = digitalizador
  page: u16,
  usage: u16,
}

fn program_of(device: &Device) -> Option<&'static str> {
  match device.vendor {
    0x256C => Some("HuionTablet"), // también Gaomon
    0x056A => Some("Centro Wacom"),
    0x28BD => Some("PenTablet"), // XP-Pen y Ugee
    // Lápiz virtual de los programas de tableta: está aunque no haya ninguna conectada
    0x00FF => None,
    // 1 y 2 son lápiz. No 4 (pantalla táctil) ni 5 (panel táctil)
    _ if device.page == 0x0D && matches!(device.usage, 1 | 2) => Some(""),
    _ => None,
  }
}

#[cfg(not(windows))]
fn devices() -> Vec<Device> {
  Vec::new()
}

#[cfg(windows)]
fn devices() -> Vec<Device> {
  use windows::Win32::UI::Input::{
    GetRawInputDeviceInfoW, GetRawInputDeviceList, RAWINPUTDEVICELIST, RID_DEVICE_INFO,
    RIDI_DEVICEINFO, RIM_TYPEHID,
  };
  let item = size_of::<RAWINPUTDEVICELIST>() as u32;
  let mut count = 0;
  // SAFETY: sin lista solo escribe cuántos hay
  unsafe { GetRawInputDeviceList(None, &mut count, item) };
  let mut list = vec![RAWINPUTDEVICELIST::default(); count as usize];
  // SAFETY: en la lista caben los "count" que se piden
  let found = unsafe { GetRawInputDeviceList(Some(list.as_mut_ptr()), &mut count, item) };
  if found == u32::MAX {
    return Vec::new(); // error: se conectó otro justo ahora
  }
  list.truncate(found as usize);

  list
    .iter()
    .filter(|d| d.dwType == RIM_TYPEHID)
    .filter_map(|d| {
      let mut size = size_of::<RID_DEVICE_INFO>() as u32;
      let mut info = RID_DEVICE_INFO { cbSize: size, ..Default::default() };
      // SAFETY: info mide lo que dice size
      let written = unsafe {
        GetRawInputDeviceInfoW(
          Some(d.hDevice),
          RIDI_DEVICEINFO,
          Some(std::ptr::from_mut(&mut info).cast()),
          &mut size,
        )
      };
      if written == u32::MAX || written == 0 {
        return None;
      }
      // SAFETY: es de tipo HID, así que esa parte es la que viene rellena
      let hid = unsafe { info.Anonymous.hid };
      Some(Device { vendor: hid.dwVendorId, page: hid.usUsagePage, usage: hid.usUsage })
    })
    .collect()
}

#[cfg(test)]
mod tests {
  use super::{Device, devices, program_of};

  fn program(vendor: u32, page: u16, usage: u16) -> Option<&'static str> {
    program_of(&Device { vendor, page, usage })
  }

  #[test]
  fn reconoce_tabletas() {
    assert_eq!(program(0x256C, 0xFF00, 1), Some("HuionTablet"));
    assert_eq!(program(0x1234, 0x0D, 2), Some(""));
  }

  #[test]
  fn no_confunde_otros() {
    assert_eq!(program(0x04F3, 0x0D, 5), None); // panel táctil
    assert_eq!(program(0x04F3, 0x0D, 4), None); // pantalla táctil
    assert_eq!(program(0x00FF, 0x0D, 1), None); // lápiz virtual
  }

  #[test]
  fn lee_los_conectados() {
    for d in devices() {
      println!("{:04X} {:04X} {:04X} {:?}", d.vendor, d.page, d.usage, program_of(&d));
    }
  }
}
