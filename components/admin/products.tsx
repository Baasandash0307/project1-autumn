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

import { Button, Card, Chip, colors, Message, money } from "./ui";

const burgerImage = require("../../assets/images/burger1.png");

function Field({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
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
    <Card>
      <Text style={styles.name}>
        {product ? "Бүтээгдэхүүн засах" : "Шинэ бүтээгдэхүүн"}
      </Text>

      <View style={styles.imageRow}>
        <Image
          source={imageUrl ? { uri: imageUrl } : burgerImage}
          style={styles.preview}
          resizeMode={imageUrl ? "cover" : "contain"}
        />
        <Button
          secondary
          label="Зураг сонгох"
          disabled={busy}
          onPress={chooseImage}
        />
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
      <Field
        label="Үнэ (₮)"
        value={price}
        onChangeText={setPrice}
        keyboardType="number-pad"
      />
      <Field
        label="Бэлтгэх хугацаа (минут)"
        value={minutes}
        onChangeText={setMinutes}
        keyboardType="number-pad"
      />
      <Field
        label="Тайлбар"
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <View style={styles.switchRow}>
        <Text style={styles.text}>Цэсэнд харуулах</Text>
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
      <Button label="+ Бүтээгдэхүүн нэмэх" onPress={() => setEditing("new")} />

      {failed && (
        <>
          <Message isError text="Бүтээгдэхүүн ачаалж чадсангүй." />
          <Button secondary label="Дахин оролдох" onPress={load} />
        </>
      )}
      {deleteError && <Message isError text={deleteError} />}
      {!products && !failed && <Message text="Ачаалж байна..." />}
      {products?.length === 0 && <Message text="Бүтээгдэхүүн алга байна." />}

      {products?.map((product) => (
        <Card key={product.id}>
          <View style={styles.productRow}>
            <Image
              source={product.image_url ? { uri: product.image_url } : burgerImage}
              style={[styles.thumbnail, !product.is_active && styles.hidden]}
              resizeMode={product.image_url ? "cover" : "contain"}
            />
            <View style={styles.productText}>
              <Text style={styles.name}>{product.name}</Text>
              <Text style={styles.muted}>
                {product.category}
                {product.is_active ? "" : " · Цэснээс нуусан"}
              </Text>
              <Text style={styles.text}>{money(product.price)}</Text>
            </View>
          </View>

          {confirmingId === product.id ? (
            <>
              <Text style={styles.text}>
                Бүр мөсөн устгах уу? Буцаах боломжгүй. Өмнөх захиалгууд хэвээр
                үлдэнэ.
              </Text>
              <View style={styles.actions}>
                <Button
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
            </>
          ) : (
            <View style={styles.actions}>
              <Button
                secondary
                label="Засах"
                disabled={deleting}
                onPress={() => {
                  setDeleteError(null);
                  setConfirmingId(null);
                  setEditing(product);
                }}
              />
              <Button
                secondary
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
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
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
  },
  text: {
    color: colors.text,
    fontSize: 14,
  },
  name: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
  imageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  preview: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.field,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  thumbnail: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.field,
  },
  hidden: {
    opacity: 0.4,
  },
  productText: {
    flex: 1,
    gap: 4,
  },
});
