import type { Result } from '../Result.js';
import { ok, err } from '../Result.js';
import { nonEmptyString, isCidLike } from '../Guards.js';

/**
 * Trait de un asset NFT
 */
export type AssetTrait = {
  trait_type: string;
  value: string | number | boolean;
};

/**
 * Propiedades para crear un Asset
 */
export interface AssetProps {
  id?: string;
  name: string;
  imageCid: string;
  traits: AssetTrait[];
  metadataCid?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Entidad Asset que representa un asset/metadata de colección NFT
 * Garantiza inmutabilidad y validación de datos
 */
export class Asset {
  readonly id?: string;
  readonly name: string;
  readonly imageCid: string;
  readonly traits: readonly AssetTrait[];
  readonly metadataCid?: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: Required<Omit<AssetProps, 'id' | 'metadataCid'>> & Pick<AssetProps, 'id' | 'metadataCid'>) {
    this.id = props.id;
    this.name = props.name;
    this.imageCid = props.imageCid;
    this.traits = Object.freeze([...props.traits]);
    this.metadataCid = props.metadataCid;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /**
   * Valida las propiedades de un Asset
   * @param props - Propiedades a validar
   * @returns Result con éxito o error de validación
   */
  static validateProps(props: AssetProps): Result<true, string> {
    if (!nonEmptyString(props.name)) {
      return err('Asset name debe ser un string no vacío');
    }

    if (!isCidLike(props.imageCid)) {
      return err('Asset imageCid debe ser un CID válido');
    }

    if (!Array.isArray(props.traits)) {
      return err('Asset traits debe ser un array');
    }

    for (let i = 0; i < props.traits.length; i++) {
      const trait = props.traits[i];
      if (!trait || typeof trait !== 'object') {
        return err(`Trait en posición ${i} debe ser un objeto`);
      }

      if (!nonEmptyString(trait.trait_type)) {
        return err(`Trait en posición ${i}: trait_type debe ser un string no vacío`);
      }

      const valueType = typeof trait.value;
      if (valueType !== 'string' && valueType !== 'number' && valueType !== 'boolean') {
        return err(`Trait en posición ${i}: value debe ser string, number o boolean`);
      }

      if (valueType === 'string' && !nonEmptyString(trait.value)) {
        return err(`Trait en posición ${i}: value string no puede estar vacío`);
      }
    }

    if (props.metadataCid !== undefined && !isCidLike(props.metadataCid)) {
      return err('Asset metadataCid debe ser un CID válido si está presente');
    }

    return ok(true);
  }

  /**
   * Crea una nueva instancia de Asset
   * @param props - Propiedades del asset (sin createdAt/updatedAt)
   * @returns Result con el Asset creado o error
   */
  static create(props: Omit<AssetProps, 'createdAt' | 'updatedAt'>): Result<Asset, string> {
    const normalizedProps: AssetProps = {
      ...props,
      name: props.name.trim(),
      traits: props.traits.map(trait => ({
        trait_type: trait.trait_type.trim(),
        value: typeof trait.value === 'string' ? trait.value.trim() : trait.value
      })),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const validation = Asset.validateProps(normalizedProps);
    if (!validation.ok) {
      return validation;
    }

    return ok(new Asset(normalizedProps as Required<Omit<AssetProps, 'id' | 'metadataCid'>> & Pick<AssetProps, 'id' | 'metadataCid'>));
  }

  /**
   * Crea una nueva instancia con traits actualizados
   * @param traits - Nuevos traits
   * @returns Result con el Asset actualizado o error
   */
  withUpdatedTraits(traits: AssetTrait[]): Result<Asset, string> {
    const updatedProps: AssetProps = {
      id: this.id,
      name: this.name,
      imageCid: this.imageCid,
      traits,
      metadataCid: this.metadataCid,
      createdAt: this.createdAt,
      updatedAt: new Date()
    };

    const validation = Asset.validateProps(updatedProps);
    if (!validation.ok) {
      return validation;
    }

    return ok(new Asset(updatedProps as Required<Omit<AssetProps, 'id' | 'metadataCid'>> & Pick<AssetProps, 'id' | 'metadataCid'>));
  }

  /**
   * Crea una nueva instancia con metadataCid actualizado
   * @param metadataCid - Nuevo CID de metadata
   * @returns Result con el Asset actualizado o error
   */
  withMetadataCid(metadataCid: string): Result<Asset, string> {
    if (!isCidLike(metadataCid)) {
      return err('metadataCid debe ser un CID válido');
    }

    const updatedProps: AssetProps = {
      id: this.id,
      name: this.name,
      imageCid: this.imageCid,
      traits: [...this.traits],
      metadataCid,
      createdAt: this.createdAt,
      updatedAt: new Date()
    };

    return ok(new Asset(updatedProps as Required<Omit<AssetProps, 'id' | 'metadataCid'>> & Pick<AssetProps, 'id' | 'metadataCid'>));
  }

  /**
   * Convierte el Asset a DTO para persistencia
   * @returns DTO del Asset con id garantizado
   */
  toDTO(): Required<Omit<AssetProps, 'id'>> & { id: string } {
    const id = this.id || `asset_${Date.now()}`;
    
    return {
      id,
      name: this.name,
      imageCid: this.imageCid,
      traits: [...this.traits],
      metadataCid: this.metadataCid || '',
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }

  /**
   * Convierte el Asset a formato de metadata NFT estándar
   * @returns Metadata record compatible con estándares NFT
   */
  toMetadataRecord(): { name: string; image: string; attributes: AssetTrait[] } {
    return {
      name: this.name,
      image: `ipfs://${this.imageCid}`,
      attributes: [...this.traits]
    };
  }
}