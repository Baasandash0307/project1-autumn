import {
  defaultCategories,
  deleteProduct,
  fetchAllProducts,
  pickAndUploadImage,
  saveProduct,
  type Product,
  type ProductInput,
} from "@/lib/products";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Image,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import {
  Badge,
  Button,
  Card,
  Chip,
  colors,
  Grid,
  Message,
  money,
  SectionTitle
} from "./ui";

const burgerImage = require("../../assets/images/burger1.png");

function Field({
  label,
  half = false,
  ...input
}: TextInputProps & { label: string; half?: boolean }) {
  return (
    <View style={[styles.field, half && styles.half]}>
      <Text style={styles.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#777B89"
        selectionColor={colors.accent}
        {...input}
        style={[styles.input, input.multiline && styles.multiline]}
      />
    </View>
  );
}

function ProductForm({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: Product | null;
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [minutes, setMinutes] = useState(String(product?.prep_minutes ?? 15));
  const [description, setDescription] = useState(product?.description ?? "");
  const [imageUrl, setImageUrl] = useState(product?.image_url ?? null);
  const [isActive, setIsActive] = useState(product?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseImage = async () => {
    setError(null);
    setBusy(true);

    try {
      const url = await pickAndUploadImage();
      if (url) setImageUrl(url);
    } catch {
      setError("Зураг оруулж чадсангүй. JPG, PNG, WebP, 5 MB хүртэл байна.");
    }

    setBusy(false);
  };

  const save = async () => {
    const input: ProductInput = {
      name: name.trim(),
      category,
      price: Number(price),
      prep_minutes: Number(minutes),
      description: description.trim(),
      image_url: imageUrl,
      is_active: isActive,
    };

    if (!input.name || !input.category) {
      setError("Нэрээ бичиж, ангиллаа сонгоно уу.");
      return;
    }

    if (!/^\d+$/.test(price) || input.price > 10_000_000) {
      setError("Үнийг зөвхөн тоогоор, 10,000,000₮ хүртэл оруулна уу.");
      return;
    }

    if (
      !/^\d+$/.test(minutes) ||
      input.prep_minutes < 1 ||
      input.prep_minutes > 240
    ) {
      setError("Бэлтгэх хугацаа 1-240 минут байна.");
      return;
    }

    setError(null);
    setBusy(true);

    try {
      await saveProduct(product?.id ?? null, input);
      onSaved();
    } catch {
      setError("Хадгалж чадсангүй. Холболтоо шалгаад дахин оролдоно уу.");
      setBusy(false);
    }
  };

  return (
    <Card style={styles.form}>
      <SectionTitle
        title={product ? "Бүтээгдэхүүн засах" : "Шинэ бүтээгдэхүүн"}
      />

      <View style={styles.imageRow}>
        <View style={styles.previewRing}>
          <Image
            source={imageUrl ? { uri: imageUrl } : burgerImage}
            style={styles.preview}
            resizeMode={imageUrl ? "cover" : "contain"}
          />
        </View>
        <View style={styles.imageText}>
          <View style={styles.actions}>
            <Button
              secondary
              icon="image"
              label="Зураг сонгох"
              disabled={busy}
              onPress={chooseImage}
            />
          </View>
        </View>
      </View>

      <Field label="Нэр" value={name} onChangeText={setName} maxLength={80} />
      <View style={styles.field}>
        <Text style={styles.muted}>Ангилал</Text>
        <View style={styles.actions}>
          {categories.map((item) => (
            <Chip
              key={item}
              label={item}
              selected={category === item}
              onPress={() => setCategory(item)}
            />
          ))}
        </View>
      </View>
      <View style={styles.pair}>
        <Field
          half
          label="Үнэ (₮)"
          value={price}
          onChangeText={setPrice}
          keyboardType="number-pad"
        />
        <Field
          half
          label="Бэлтгэх хугацаа (минут)"
          value={minutes}
          onChangeText={setMinutes}
          keyboardType="number-pad"
        />
      </View>
      <Field
        label="Тайлбар"
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.text}>Цэсэнд харуулах</Text>
          <Text style={styles.muted}>Унтраавал хэрэглэгчид харагдахгүй</Text>
        </View>
        <Switch
          accessibilityLabel="Цэсэнд харуулах"
          value={isActive}
          onValueChange={setIsActive}
          trackColor={{ true: colors.accent, false: colors.field }}
        />
      </View>

      {error && <Message isError text={error} />}

      <View style={styles.actions}>
        <Button
          grow
          icon="check"
          label={busy ? "Түр хүлээнэ үү..." : "Хадгалах"}
          disabled={busy}
          onPress={save}
        />
        <Button secondary label="Болих" disabled={busy} onPress={onClose} />
      </View>
    </Card>
  );
}

export default function AdminProducts() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const categories = [
    ...new Set([
      ...defaultCategories,
      ...(products ?? []).map((product) => product.category),
    ]),
  ];

  const load = useCallback(async () => {
    try {
      setProducts(await fetchAllProducts());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const remove = async (product: Product) => {
    setDeleteError(null);
    setDeleting(true);

    try {
      await deleteProduct(product.id);
    } catch {
      setDeleteError(`"${product.name}" бүтээгдэхүүнийг устгаж чадсангүй.`);
    }

    await load();
    setConfirmingId(null);
    setDeleting(false);
  };

  if (editing) {
    return (
      <ProductForm
        product={editing === "new" ? null : editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void load();
        }}
      />
    );
  }

  return (
    <>
      <View style={styles.toolbar}>
        <Text style={styles.muted}>
          {products ? `${products.length} бүтээгдэхүүн` : ""}
        </Text>
        <Button
          icon="plus"
          label="Бүтээгдэхүүн нэмэх"
          onPress={() => setEditing("new")}
        />
      </View>

      {failed && (
        <>
          <Message isError text="Бүтээгдэхүүн ачаалж чадсангүй." />
          <Button secondary label="Дахин оролдох" onPress={load} />
        </>
      )}
      {deleteError && <Message isError text={deleteError} />}
      {!products && !failed && <Message text="Ачаалж байна..." />}
      {products?.length === 0 && <Message text="Бүтээгдэхүүн алга байна." />}

      <Grid minWidth={240}>
        {products?.map((product) => (
          <Card key={product.id} style={styles.tile}>
            <View style={styles.tileTop}>
              <View style={styles.thumbRing}>
                <Image
                  source={
                    product.image_url ? { uri: product.image_url } : burgerImage
                  }
                  style={[
                    styles.thumbnail,
                    !product.is_active && styles.hidden,
                  ]}
                  resizeMode={product.image_url ? "cover" : "contain"}
                />
              </View>
              {!product.is_active && (
                <View style={styles.hiddenBadge}>
                  <Badge label="Нуусан" color={colors.muted} />
                </View>
              )}
            </View>

            <View style={styles.productText}>
              <Text style={styles.name} numberOfLines={1}>
                {product.name}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.category}>{product.category}</Text>
                <Text style={styles.muted}>{product.prep_minutes} мин</Text>
              </View>
              <Text style={styles.price}>{money(product.price)}</Text>
            </View>

            {confirmingId === product.id ? (
              <View style={styles.confirm}>
                <Text style={styles.text}>
                  Бүр мөсөн устгах уу? Буцаах боломжгүй. Өмнөх захиалгууд хэвээр
                  үлдэнэ.
                </Text>
                <View style={styles.actions}>
                  <Button
                    grow
                    variant="danger"
                    icon="trash"
                    label={deleting ? "Устгаж байна..." : "Тийм, устгах"}
                    disabled={deleting}
                    onPress={() => remove(product)}
                  />
                  <Button
                    secondary
                    label="Болих"
                    disabled={deleting}
                    onPress={() => setConfirmingId(null)}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.actions}>
                <Button
                  grow
                  secondary
                  icon="pencil"
                  label="Засах"
                  disabled={deleting}
                  onPress={() => {
                    setDeleteError(null);
                    setConfirmingId(null);
                    setEditing(product);
                  }}
                />
                <Button
                  variant="danger"
                  icon="trash"
                  label="Устгах"
                  disabled={deleting}
                  onPress={() => {
                    setDeleteError(null);
                    setConfirmingId(product.id);
                  }}
                />
              </View>
            )}
          </Card>
        ))}
      </Grid>
    </>
  );
}

const styles = StyleSheet.create({
  form: {
    width: "100%",
    maxWidth: 640,
    gap: 16,
  },
  field: {
    gap: 6,
  },
  half: {
    flexGrow: 1,
    flexBasis: 200,
  },
  pair: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.field,
    color: colors.text,
    fontSize: 16,
  },
  multiline: {
    minHeight: 90,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  text: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  name: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  imageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  imageText: {
    flex: 1,
    gap: 10,
  },
  previewRing: {
    padding: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.accentSoft,
  },
  preview: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.field,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.field,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  tile: {
    gap: 14,
  },
  tileTop: {
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.field,
  },
  thumbRing: {
    padding: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.accentSoft,
  },
  thumbnail: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  hidden: {
    opacity: 0.35,
  },
  hiddenBadge: {
    position: "absolute",
    top: 10,
    right: 10,
  },
  productText: {
    gap: 6,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  category: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: colors.accentSoft,
  },
  price: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
  },
  confirm: {
    gap: 10,
  },
});
