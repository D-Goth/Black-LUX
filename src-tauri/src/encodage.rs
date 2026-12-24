use crate::erreurs::{Erreur, Resultat};
use serde::{Deserialize, Serialize};

// [ENC-01]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum Encodage {
    #[default]
    #[serde(rename = "UTF-8")]
    Utf8,
    #[serde(rename = "UTF-8 BOM")]
    Utf8Bom,
    #[serde(rename = "UTF-16 LE")]
    Utf16Le,
    #[serde(rename = "UTF-16 BE")]
    Utf16Be,
    #[serde(rename = "Windows-1252")]
    Windows1252,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum Fins {
    #[default]
    #[serde(rename = "LF")]
    Lf,
    #[serde(rename = "CRLF")]
    Crlf,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Decode {
    pub texte: String,
    pub encodage: Encodage,
    pub fins: Fins,
    pub mixtes: bool,
}

// [ENC-02]
pub fn decoder(octets: &[u8]) -> Resultat<Decode> {
    let (brut, encodage) = if let Some(reste) = octets.strip_prefix(b"\xEF\xBB\xBF") {
        match std::str::from_utf8(reste) {
            Ok(t) => (t.to_owned(), Encodage::Utf8Bom),
            Err(_) => return Err(Erreur::Binaire),
        }
    } else if let Some(reste) = octets.strip_prefix(b"\xFF\xFE") {
        (utf16(reste, u16::from_le_bytes)?, Encodage::Utf16Le)
    } else if let Some(reste) = octets.strip_prefix(b"\xFE\xFF") {
        (utf16(reste, u16::from_be_bytes)?, Encodage::Utf16Be)
    } else if octets.contains(&0) {
        return Err(Erreur::Binaire);
    } else {
        match std::str::from_utf8(octets) {
            Ok(t) => (t.to_owned(), Encodage::Utf8),
            Err(_) => {
                let (t, _) = encoding_rs::WINDOWS_1252.decode_without_bom_handling(octets);
                (t.into_owned(), Encodage::Windows1252)
            }
        }
    };
    let crlf = brut.matches("\r\n").count();
    let lf = brut.matches('\n').count() - crlf;
    let cr = brut.matches('\r').count() - crlf;
    Ok(Decode {
        texte: brut.replace("\r\n", "\n").replace('\r', "\n"),
        encodage,
        fins: if crlf > lf { Fins::Crlf } else { Fins::Lf },
        mixtes: cr > 0 || (crlf > 0 && lf > 0),
    })
}

fn utf16(octets: &[u8], lire: fn([u8; 2]) -> u16) -> Resultat<String> {
    let (paires, reste) = octets.as_chunks::<2>();
    if !reste.is_empty() {
        return Err(Erreur::Binaire);
    }
    let unites = paires.iter().map(|p| lire(*p));
    char::decode_utf16(unites)
        .collect::<Result<String, _>>()
        .map_err(|_| Erreur::Binaire)
}

// [ENC-03]
pub fn encoder(texte: &str, encodage: Encodage, fins: Fins) -> Resultat<Vec<u8>> {
    let normal = texte.replace("\r\n", "\n");
    let normal = match fins {
        Fins::Lf => normal,
        Fins::Crlf => normal.replace('\n', "\r\n"),
    };
    Ok(match encodage {
        Encodage::Utf8 => normal.into_bytes(),
        Encodage::Utf8Bom => [b"\xEF\xBB\xBF", normal.as_bytes()].concat(),
        Encodage::Utf16Le => std::iter::once(0xFEFF)
            .chain(normal.encode_utf16())
            .flat_map(u16::to_le_bytes)
            .collect(),
        Encodage::Utf16Be => std::iter::once(0xFEFF)
            .chain(normal.encode_utf16())
            .flat_map(u16::to_be_bytes)
            .collect(),
        Encodage::Windows1252 => {
            let (octets, _, perte) = encoding_rs::WINDOWS_1252.encode(&normal);
            if perte {
                let fautif = normal
                    .chars()
                    .find(|c| {
                        encoding_rs::WINDOWS_1252
                            .encode(c.encode_utf8(&mut [0; 4]))
                            .2
                    })
                    .unwrap_or('?');
                return Err(Erreur::NonRepresentable(fautif, "Windows-1252"));
            }
            octets.into_owned()
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn aller_retour_dans_chaque_encodage() {
        for e in [
            Encodage::Utf8,
            Encodage::Utf8Bom,
            Encodage::Utf16Le,
            Encodage::Utf16Be,
            Encodage::Windows1252,
        ] {
            for f in [Fins::Lf, Fins::Crlf] {
                let texte = "é à ç €\nligne 2\n";
                let relu = decoder(&encoder(texte, e, f).unwrap()).unwrap();
                assert_eq!(
                    (relu.texte.as_str(), relu.encodage, relu.fins, relu.mixtes),
                    (texte, e, f, false)
                );
            }
        }
    }

    #[test]
    fn tout_octet_windows_1252_survit() {
        let octets: Vec<u8> = (1..=255).filter(|o| *o != b'\r' && *o != b'\n').collect();
        let d = decoder(&octets).unwrap();
        assert_eq!(d.encodage, Encodage::Windows1252);
        assert_eq!(encoder(&d.texte, d.encodage, d.fins).unwrap(), octets);
    }

    #[test]
    fn refuse_de_perdre_un_caractere() {
        assert!(matches!(
            encoder("ok → non", Encodage::Windows1252, Fins::Lf),
            Err(Erreur::NonRepresentable('→', _))
        ));
    }

    #[test]
    fn signale_les_fins_melangees() {
        assert!(decoder(b"a\r\nb\nc").unwrap().mixtes);
        assert!(decoder(b"a\rb").unwrap().mixtes);
        assert!(!decoder(b"a\r\nb\r\n").unwrap().mixtes);
    }

    #[test]
    fn refuse_un_binaire() {
        assert!(matches!(decoder(b"MZ\0\x01"), Err(Erreur::Binaire)));
    }
}
