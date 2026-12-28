import { defineArrayMember, defineField, defineType } from 'sanity';

// One document: the whole Available kittens page. The breeder adds a kitten as a card, like posts in WordPress: name, Available or Reserved, the
// main photo, up to two more, a few words and a description. The order of the cards is the order on the site (drag to change it); a kitten that
// has gone home is simply deleted.
export const kittensPage = defineType({
  name: 'kittensPage',
  title: 'Available kittens',
  type: 'document',
  fields: [
    defineField({
      name: 'kittens',
      title: 'Kittens',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'kitten',
          title: 'Kitten',
          fields: [
            defineField({ name: 'name', title: 'Name', type: 'string', validation: (r) => r.required() }),
            defineField({
              name: 'status',
              title: 'Available or reserved?',
              type: 'string',
              options: {
                list: [
                  { title: 'Available', value: 'available' },
                  { title: 'Reserved', value: 'reserved' },
                ],
                layout: 'radio',
                direction: 'horizontal',
              },
              initialValue: 'available',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'photo',
              title: 'Main photo',
              description: 'The one shown on the page.',
              type: 'image',
              options: { hotspot: true },
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'morePhotos',
              title: 'More photos (up to 2)',
              description: 'Visitors see them when they click the main photo.',
              type: 'array',
              of: [defineArrayMember({ type: 'image', options: { hotspot: true } })],
              options: { layout: 'grid' },
              validation: (r) => r.max(2),
            }),
            defineField({ name: 'line', title: 'In a few words', description: 'e.g. "Curious and playful little girl"', type: 'string' }),
            defineField({ name: 'text', title: 'Description', type: 'text', rows: 4 }),
            defineField({ name: 'alt', title: 'Photo description (optional)', description: 'For people who cannot see the photo and for Google. Leave empty and the name is used.', type: 'string' }),
          ],
          preview: {
            select: { title: 'name', status: 'status', media: 'photo' },
            prepare: ({ title, status, media }) => ({ title, subtitle: status === 'reserved' ? 'Reserved' : 'Available', media }),
          },
        }),
      ],
    }),
  ],
  preview: { prepare: () => ({ title: 'Available kittens' }) },
});
