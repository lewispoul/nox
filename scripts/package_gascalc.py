"""Create a local, self-contained share ZIP. Never publish or include runtime data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse
import hashlib
from sync_gascalc import synchronize, ROOT, MODULE


def package(output):
    synchronize(check=True)
    output.mkdir(parents=True, exist_ok=True)
    instructions = '''GasCalc — ouverture sans installation

1. Extraire ce ZIP.
2. Ouvrir GasCalc.html dans Chrome, Edge, Firefox ou Safari récent.
3. Cliquer sur « Réacteur Parr » pour le calcul pendant la chauffe.

Calculs et banque intégrés : aucun compte, Node, Python, serveur NOx ou réseau
nécessaire. Un navigateur est le seul logiciel requis. Pour partager un lien,
héberger GasCalc.html (renommable en index.html) sur un hébergement statique.
Le téléchargement lui-même doit conserver les mentions de licence jointes.
127.0.0.1 est une adresse locale, pas un lien pour les collègues.

Les références personnelles enregistrées dans le navigateur ne sont pas
transférées. Les PDF et liens scientifiques externes nécessitent Internet.
Le PDF Stull personnel, les expériences, les bases privées et les identifiants
NOx ne sont pas inclus. La banque contient des cellules OCR : consulter les
provenances et limites affichées. Le calcul est une estimation, pas une
validation de limites d'équipement ou de procédé.

Réacteur : température imposée, gaz libre, volume liquide et vapeur; réaction
optionnelle à conversion supposée, sans prédiction de cinétique ni d'exothermie.
Toutes les équations et méthodes sont consultables dans le panneau.
'''
    files = {'GasCalc.html': (MODULE / 'index.html').read_bytes(),
             'LICENSE-donnees.txt': (MODULE / 'LICENSE-donnees.txt').read_bytes(),
             'SOURCES.md': (MODULE / 'SOURCES.md').read_bytes(),
             'LIRE-MOI.txt': instructions.encode('utf-8')}
    for name in ['LICENSE', 'LICENSE.txt', 'LICENSE.md']:
        if (ROOT / name).is_file():
            files['LICENSE-NOx.txt'] = (ROOT / name).read_bytes()
            break
    hashes = '\n'.join(hashlib.sha256(data).hexdigest()+'  '+name for name, data in files.items())+'\n'
    files['SHA256SUMS.txt'] = hashes.encode('utf-8')
    target = output / 'GasCalc-partage.zip'
    with ZipFile(target, 'w', ZIP_DEFLATED) as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    # A direct HTML for review, alongside the archive. This is a generated
    # artifact, not an independent application checkout.
    (output / 'GasCalc.html').write_bytes(files['GasCalc.html'])
    print(target)
    print('HTML SHA-256: '+hashlib.sha256(files['GasCalc.html']).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=ROOT / '.run/gascalc-share')
    package(parser.parse_args().output.resolve())
